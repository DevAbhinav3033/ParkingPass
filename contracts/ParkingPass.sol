// SPDX-License-Identifier: MIT
pragma solidity ^0.8.18;

contract ParkingPass {
    struct Pass {
        address owner;
        uint256 expiry;
        uint256 duration;
        uint256 creditWei;
        bool active;
    }

    mapping(uint256 => Pass) public passes;
    uint256 public passCounter;
    
    // Price per minute in wei (0.001 ETH per minute)
    uint256 public constant PRICE_PER_MINUTE = 1e15;
    
    event PassCreated(
        uint256 indexed passId, 
        address indexed owner, 
        uint256 expiry, 
        uint256 duration, 
        uint256 creditWei
    );
    
    event PassExtended(
        uint256 indexed passId, 
        address indexed owner, 
        uint256 newExpiry, 
        uint256 extendedSeconds
    );

    constructor() {
        passCounter = 0;
    }

    function buyPass(uint256 durationMinutes) external payable returns (uint256) {
        require(durationMinutes > 0, "Duration must be greater than 0");
        
        uint256 requiredPayment = durationMinutes * PRICE_PER_MINUTE;
        require(msg.value >= requiredPayment, "Insufficient payment");
        
        passCounter++;
        uint256 passId = passCounter;
        uint256 expiry = block.timestamp + (durationMinutes * 60);
        
        // Store excess payment as credit
        uint256 credit = msg.value - requiredPayment;
        
        passes[passId] = Pass({
            owner: msg.sender,
            expiry: expiry,
            duration: durationMinutes * 60, // Store in seconds
            creditWei: credit,
            active: true
        });
        
        emit PassCreated(passId, msg.sender, expiry, durationMinutes * 60, credit);
        
        return passId;
    }

    function extendPass(uint256 passId, uint256 extraMinutes) external payable {
        require(passes[passId].active, "Pass does not exist or is inactive");
        require(extraMinutes > 0, "Extension must be greater than 0");
        
        Pass storage pass = passes[passId];
        uint256 extensionCost = extraMinutes * PRICE_PER_MINUTE;
        uint256 totalPayment = msg.value + pass.creditWei;
        
        require(totalPayment >= extensionCost, "Insufficient payment for extension");
        
        // Update expiry
        uint256 extraSeconds = extraMinutes * 60;
        pass.expiry += extraSeconds;
        pass.duration += extraSeconds;
        
        // Update credit (remaining payment after extension)
        pass.creditWei = totalPayment - extensionCost;
        
        emit PassExtended(passId, pass.owner, pass.expiry, extraSeconds);
    }

    function getPass(uint256 passId) external view returns (
        address owner,
        uint256 expiry,
        uint256 duration,
        uint256 creditWei,
        bool active
    ) {
        Pass memory pass = passes[passId];
        return (pass.owner, pass.expiry, pass.duration, pass.creditWei, pass.active);
    }

    function isPassValid(uint256 passId) external view returns (bool) {
        Pass memory pass = passes[passId];
        return pass.active && block.timestamp < pass.expiry;
    }

    function getTimeUntilExpiry(uint256 passId) external view returns (uint256) {
        Pass memory pass = passes[passId];
        if (!pass.active || block.timestamp >= pass.expiry) {
            return 0;
        }
        return pass.expiry - block.timestamp;
    }

    function deactivatePass(uint256 passId) external {
        require(passes[passId].owner == msg.sender, "Only pass owner can deactivate");
        passes[passId].active = false;
    }
}