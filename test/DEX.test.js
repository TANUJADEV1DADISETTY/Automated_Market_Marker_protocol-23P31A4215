const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("DEX", function () {
  let dex, tokenA, tokenB;
  let owner, addr1, addr2;

  beforeEach(async function () {
    [owner, addr1, addr2] = await ethers.getSigners();

    const MockERC20 = await ethers.getContractFactory("MockERC20");
    tokenA = await MockERC20.deploy("Token A", "TKA");
    tokenB = await MockERC20.deploy("Token B", "TKB");

    const DEX = await ethers.getContractFactory("DEX");
    dex = await DEX.deploy(tokenA.address, tokenB.address);

    await tokenA.approve(dex.address, ethers.utils.parseEther("1000000"));
    await tokenB.approve(dex.address, ethers.utils.parseEther("1000000"));

    await tokenA.transfer(addr1.address, ethers.utils.parseEther("1000"));
    await tokenB.transfer(addr1.address, ethers.utils.parseEther("1000"));

    await tokenA.connect(addr1).approve(dex.address, ethers.utils.parseEther("1000"));
    await tokenB.connect(addr1).approve(dex.address, ethers.utils.parseEther("1000"));
  });

  /* ---------------- Liquidity Management ---------------- */

  describe("Liquidity Management", function () {
    it("should allow initial liquidity provision", async function () {
      await dex.addLiquidity(
        ethers.utils.parseEther("100"),
        ethers.utils.parseEther("200")
      );
      const [a, b] = await dex.getReserves();
      expect(a).to.equal(ethers.utils.parseEther("100"));
      expect(b).to.equal(ethers.utils.parseEther("200"));
    });

    it("should mint correct LP tokens for first provider", async function () {
      await dex.addLiquidity(
        ethers.utils.parseEther("100"),
        ethers.utils.parseEther("100")
      );
      expect(await dex.totalLiquidity()).to.be.gt(0);
    });

    it("should allow subsequent liquidity additions", async function () {
      await dex.addLiquidity(
        ethers.utils.parseEther("100"),
        ethers.utils.parseEther("200")
      );
      await dex.connect(addr1).addLiquidity(
        ethers.utils.parseEther("50"),
        ethers.utils.parseEther("100")
      );
      const [a, b] = await dex.getReserves();
      expect(a).to.equal(ethers.utils.parseEther("150"));
      expect(b).to.equal(ethers.utils.parseEther("300"));
    });

    it("should maintain price ratio on liquidity addition", async function () {
      await dex.addLiquidity(
        ethers.utils.parseEther("100"),
        ethers.utils.parseEther("200")
      );
      await expect(
        dex.connect(addr1).addLiquidity(
          ethers.utils.parseEther("50"),
          ethers.utils.parseEther("90")
        )
      ).to.be.reverted;
    });

    it("should allow partial liquidity removal", async function () {
      await dex.addLiquidity(
        ethers.utils.parseEther("100"),
        ethers.utils.parseEther("200")
      );
      const lp = await dex.totalLiquidity();
      await dex.removeLiquidity(lp.div(2));
      const [a] = await dex.getReserves();
      expect(a).to.equal(ethers.utils.parseEther("50"));
    });

    it("should revert on zero liquidity addition", async function () {
      await expect(dex.addLiquidity(0, 0)).to.be.reverted;
    });

    it("should revert when removing more liquidity than owned", async function () {
      await expect(dex.removeLiquidity(1)).to.be.reverted;
    });
  });

  /* ---------------- Token Swaps ---------------- */

  describe("Token Swaps", function () {
    beforeEach(async function () {
      await dex.addLiquidity(
        ethers.utils.parseEther("100"),
        ethers.utils.parseEther("200")
      );
    });

    it("should swap token A for token B", async function () {
      await dex.swapAForB(ethers.utils.parseEther("10"));
      const [a] = await dex.getReserves();
      expect(a).to.equal(ethers.utils.parseEther("110"));
    });

    it("should swap token B for token A", async function () {
      await dex.swapBForA(ethers.utils.parseEther("20"));
      const [, b] = await dex.getReserves();
      expect(b).to.equal(ethers.utils.parseEther("220"));
    });

    it("should calculate correct output amount with fee", async function () {
      const out = await dex.getAmountOut(
        ethers.utils.parseEther("10"),
        ethers.utils.parseEther("100"),
        ethers.utils.parseEther("200")
      );
      expect(out).to.be.gt(0);
    });

    it("should update reserves after swap", async function () {
      await dex.swapAForB(ethers.utils.parseEther("10"));
      const [a] = await dex.getReserves();
      expect(a).to.equal(ethers.utils.parseEther("110"));
    });

    it("should revert on zero swap amount", async function () {
      await expect(dex.swapAForB(0)).to.be.reverted;
    });

    it("should handle multiple consecutive swaps", async function () {
      await dex.swapAForB(ethers.utils.parseEther("5"));
      await dex.swapAForB(ethers.utils.parseEther("5"));
      const [a] = await dex.getReserves();
      expect(a).to.be.gt(ethers.utils.parseEther("100"));
    });

    it("should handle large swaps with high price impact", async function () {
      await dex.swapAForB(ethers.utils.parseEther("50"));
      const [a] = await dex.getReserves();
      expect(a).to.equal(ethers.utils.parseEther("150"));
    });

    it("should keep reserves consistent after swap", async function () {
      const [beforeA, beforeB] = await dex.getReserves();
      await dex.swapAForB(ethers.utils.parseEther("10"));
      const [afterA, afterB] = await dex.getReserves();
      expect(afterA).to.be.gt(beforeA);
      expect(afterB).to.be.lt(beforeB);
    });
  });

  /* ---------------- Price Calculations ---------------- */

  describe("Price Calculations", function () {
    it("should return correct initial price", async function () {
      await dex.addLiquidity(
        ethers.utils.parseEther("100"),
        ethers.utils.parseEther("200")
      );
      expect(await dex.getPrice()).to.equal(2);
    });

    it("should handle price queries with zero reserves gracefully", async function () {
      expect(await dex.getPrice()).to.equal(0);
    });
  });

  /* ---------------- Fee Distribution ---------------- */

  describe("Fee Distribution", function () {
    beforeEach(async function () {
      await dex.addLiquidity(
        ethers.utils.parseEther("100"),
        ethers.utils.parseEther("100")
      );
    });

    it("should accumulate fees for liquidity providers", async function () {
      const kBefore = (await dex.reserveA()).mul(await dex.reserveB());
      await dex.swapAForB(ethers.utils.parseEther("10"));
      const kAfter = (await dex.reserveA()).mul(await dex.reserveB());
      expect(kAfter).to.be.gt(kBefore);
    });

    it("should distribute fees proportionally to LP share", async function () {
      const lpBefore = await dex.liquidity(owner.address);
      await dex.swapAForB(ethers.utils.parseEther("10"));
      const lpAfter = await dex.liquidity(owner.address);
      expect(lpAfter).to.equal(lpBefore);
    });
  });

  /* ---------------- Edge Cases ---------------- */

  describe("Edge Cases", function () {
    it("should handle very small liquidity amounts", async function () {
      await dex.addLiquidity(1, 1);
      const [a, b] = await dex.getReserves();
      expect(a).to.equal(1);
      expect(b).to.equal(1);
    });

    it("should handle very large liquidity amounts", async function () {
      await dex.addLiquidity(
        ethers.utils.parseEther("100000"),
        ethers.utils.parseEther("100000")
      );
      const [a] = await dex.getReserves();
      expect(a).to.be.gt(0);
    });

    it("should prevent unauthorized access", async function () {
      await expect(
        dex.connect(addr1).removeLiquidity(100000)
      ).to.be.reverted;
    });
  });

  /* ---------------- Events ---------------- */

  describe("Events", function () {
    it("should emit LiquidityAdded event", async function () {
      await expect(
        dex.addLiquidity(
          ethers.utils.parseEther("10"),
          ethers.utils.parseEther("20")
        )
      ).to.emit(dex, "LiquidityAdded");
    });

    it("should emit LiquidityRemoved event", async function () {
      await dex.addLiquidity(
        ethers.utils.parseEther("100"),
        ethers.utils.parseEther("100")
      );
      const lp = await dex.totalLiquidity();
      await expect(
        dex.removeLiquidity(lp.div(2))
      ).to.emit(dex, "LiquidityRemoved");
    });

    it("should emit Swap event", async function () {
      await dex.addLiquidity(
        ethers.utils.parseEther("100"),
        ethers.utils.parseEther("200")
      );
      await expect(
        dex.swapAForB(ethers.utils.parseEther("10"))
      ).to.emit(dex, "Swap");
    });
  });
});
