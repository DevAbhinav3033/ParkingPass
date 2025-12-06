const { expect } = require("chai");
const { ethers } = require("hardhat");
const { parseEther, formatEther } = require("ethers");

describe("ParkingPass", function () {
    let ParkingPass;
    let parkingPass;
    let owner;
    let user1;
    let user2;
    
    const PRICE_PER_MINUTE = parseEther("0.001"); // 0.001 ETH per minute

    beforeEach(async function () {
        // Get signers
        [owner, user1, user2] = await ethers.getSigners();
        
        // Deploy contract
        ParkingPass = await ethers.getContractFactory("ParkingPass");
        parkingPass = await ParkingPass.deploy();
        await parkingPass.waitForDeployment();
    });

    describe("Deployment", function () {
        it("Should set the correct price per minute", async function () {
            expect(await parkingPass.PRICE_PER_MINUTE()).to.equal(PRICE_PER_MINUTE);
        });

        it("Should initialize pass counter to 0", async function () {
            expect(await parkingPass.passCounter()).to.equal(0);
        });
    });

    describe("Buying passes", function () {
        it("Should allow users to buy a pass", async function () {
            const durationMinutes = 60; // 1 hour
            const requiredPayment = PRICE_PER_MINUTE * BigInt(durationMinutes);
            
            await expect(
                parkingPass.connect(user1).buyPass(durationMinutes, {
                    value: requiredPayment
                })
            ).to.emit(parkingPass, "PassCreated");
            
            expect(await parkingPass.passCounter()).to.equal(1);
        });

        it("Should store excess payment as credit", async function () {
            const durationMinutes = 30;
            const requiredPayment = PRICE_PER_MINUTE * BigInt(durationMinutes);
            const extraCredit = parseEther("0.01");
            const totalPayment = requiredPayment + extraCredit;
            
            await parkingPass.connect(user1).buyPass(durationMinutes, {
                value: totalPayment
            });
            
            const passInfo = await parkingPass.getPass(1);
            expect(passInfo.creditWei).to.equal(extraCredit);
        });

        it("Should reject insufficient payment", async function () {
            const durationMinutes = 60;
            const insufficientPayment = PRICE_PER_MINUTE * BigInt(durationMinutes - 10);
            
            await expect(
                parkingPass.connect(user1).buyPass(durationMinutes, {
                    value: insufficientPayment
                })
            ).to.be.revertedWith("Insufficient payment");
        });

        it("Should reject zero duration", async function () {
            await expect(
                parkingPass.connect(user1).buyPass(0, { value: 0 })
            ).to.be.revertedWith("Duration must be greater than 0");
        });
    });

    describe("Pass management", function () {
        beforeEach(async function () {
            // Buy a pass for testing
            const durationMinutes = 60;
            const requiredPayment = PRICE_PER_MINUTE * BigInt(durationMinutes);
            const extraCredit = parseEther("0.05");
            
            await parkingPass.connect(user1).buyPass(durationMinutes, {
                value: requiredPayment + extraCredit
            });
        });

        it("Should return correct pass information", async function () {
            const passInfo = await parkingPass.getPass(1);
            
            expect(passInfo.owner).to.equal(user1.address);
            expect(passInfo.active).to.be.true;
            expect(passInfo.creditWei).to.equal(parseEther("0.05"));
        });

        it("Should correctly check pass validity", async function () {
            expect(await parkingPass.isPassValid(1)).to.be.true;
        });

        it("Should calculate time until expiry", async function () {
            const timeUntilExpiry = await parkingPass.getTimeUntilExpiry(1);
            expect(timeUntilExpiry).to.be.greaterThan(0);
        });

        it("Should allow pass owner to deactivate pass", async function () {
            await parkingPass.connect(user1).deactivatePass(1);
            
            const passInfo = await parkingPass.getPass(1);
            expect(passInfo.active).to.be.false;
        });

        it("Should prevent non-owner from deactivating pass", async function () {
            await expect(
                parkingPass.connect(user2).deactivatePass(1)
            ).to.be.revertedWith("Only pass owner can deactivate");
        });
    });

    describe("Pass extension", function () {
        beforeEach(async function () {
            // Buy a pass with credit for testing
            const durationMinutes = 30;
            const requiredPayment = PRICE_PER_MINUTE * BigInt(durationMinutes);
            const extraCredit = parseEther("0.1"); // Enough for extensions
            
            await parkingPass.connect(user1).buyPass(durationMinutes, {
                value: requiredPayment + extraCredit
            });
        });

        it("Should extend pass using stored credit", async function () {
            const extensionMinutes = 60;
            
            await expect(
                parkingPass.connect(user2).extendPass(1, extensionMinutes)
            ).to.emit(parkingPass, "PassExtended");
        });

        it("Should extend pass with additional payment", async function () {
            const extensionMinutes = 120; // Requires more than stored credit
            const additionalPayment = parseEther("0.05");
            
            await expect(
                parkingPass.connect(user2).extendPass(1, extensionMinutes, {
                    value: additionalPayment
                })
            ).to.emit(parkingPass, "PassExtended");
        });

        it("Should reject extension of inactive pass", async function () {
            await parkingPass.connect(user1).deactivatePass(1);
            
            await expect(
                parkingPass.connect(user2).extendPass(1, 30)
            ).to.be.revertedWith("Pass does not exist or is inactive");
        });

        it("Should reject extension with insufficient payment", async function () {
            const extensionMinutes = 1000; // Way more than available credit
            
            await expect(
                parkingPass.connect(user2).extendPass(1, extensionMinutes)
            ).to.be.revertedWith("Insufficient payment for extension");
        });

        it("Should update pass duration and expiry correctly", async function () {
            const initialPassInfo = await parkingPass.getPass(1);
            const extensionMinutes = 30;
            
            await parkingPass.connect(user2).extendPass(1, extensionMinutes);
            
            const updatedPassInfo = await parkingPass.getPass(1);
            const expectedDuration = initialPassInfo.duration + BigInt(extensionMinutes * 60);
            
            expect(updatedPassInfo.duration).to.equal(expectedDuration);
            expect(updatedPassInfo.expiry).to.be.greaterThan(initialPassInfo.expiry);
        });
    });

    describe("Edge cases", function () {
        it("Should handle non-existent pass queries gracefully", async function () {
            const passInfo = await parkingPass.getPass(999);
            expect(passInfo.active).to.be.false;
            expect(passInfo.owner).to.equal("0x0000000000000000000000000000000000000000");
        });

        it("Should return false for validity check of non-existent pass", async function () {
            expect(await parkingPass.isPassValid(999)).to.be.false;
        });

        it("Should return 0 for time until expiry of non-existent pass", async function () {
            expect(await parkingPass.getTimeUntilExpiry(999)).to.equal(0);
        });
    });
});