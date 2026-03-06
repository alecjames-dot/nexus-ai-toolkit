// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/// @title BasicVault
/// @notice A minimal NEX (native token) vault with deposit/withdraw.
///
///         Security patterns demonstrated:
///         - Reentrancy guard on withdraw (ReentrancyGuard)
///         - Checks-effects-interactions pattern
///         - Emergency pause (Pausable)
///         - Custom errors (gas-efficient)
///         - Event emission for all state changes
///
/// @dev This is a learning template. For production use, consider:
///         - ERC-4626 for tokenized vault shares
///         - Time-locked withdrawals for governance security
///         - Multi-sig ownership for access control
contract BasicVault is ReentrancyGuard, Ownable, Pausable {
    /// @dev Per-user balance tracking (in wei)
    mapping(address => uint256) private _balances;

    /// @dev Total deposits tracked explicitly for accounting clarity
    uint256 private _totalDeposited;

    event Deposited(address indexed user, uint256 amount, uint256 newBalance);
    event Withdrawn(address indexed user, uint256 amount, uint256 newBalance);
    event EmergencyWithdraw(address indexed to, uint256 amount);

    error ZeroAmount();
    error InsufficientBalance(address user, uint256 requested, uint256 available);
    error TransferFailed();
    error InvalidRecipient();

    /// @param initialOwner Address that receives owner role (can pause/unpause)
    constructor(address initialOwner) Ownable(initialOwner) {}

    // -------------------------------------------------------------------------
    // User-facing functions
    // -------------------------------------------------------------------------

    /// @notice Deposit NEX into the vault
    /// @dev Emits Deposited event
    function deposit() external payable whenNotPaused {
        if (msg.value == 0) revert ZeroAmount();

        _balances[msg.sender] += msg.value;
        _totalDeposited += msg.value;

        emit Deposited(msg.sender, msg.value, _balances[msg.sender]);
    }

    /// @notice Withdraw NEX from the vault
    /// @dev Protected against reentrancy. Uses checks-effects-interactions.
    /// @param amount Amount in wei to withdraw
    function withdraw(uint256 amount) external nonReentrant whenNotPaused {
        if (amount == 0) revert ZeroAmount();

        uint256 available = _balances[msg.sender];
        if (amount > available) revert InsufficientBalance(msg.sender, amount, available);

        // Effects: update state before external call
        _balances[msg.sender] -= amount;
        _totalDeposited -= amount;

        // Interactions: external call last
        (bool success, ) = payable(msg.sender).call{value: amount}("");
        if (!success) revert TransferFailed();

        emit Withdrawn(msg.sender, amount, _balances[msg.sender]);
    }

    // -------------------------------------------------------------------------
    // View functions
    // -------------------------------------------------------------------------

    /// @notice Get a user's vault balance
    /// @param user Address to query
    /// @return Balance in wei
    function balanceOf(address user) external view returns (uint256) {
        return _balances[user];
    }

    /// @notice Total NEX held in the vault (should equal address(this).balance)
    function totalDeposited() external view returns (uint256) {
        return _totalDeposited;
    }

    // -------------------------------------------------------------------------
    // Owner functions
    // -------------------------------------------------------------------------

    /// @notice Pause all deposits and withdrawals (emergency use)
    function pause() external onlyOwner {
        _pause();
    }

    /// @notice Unpause the vault
    function unpause() external onlyOwner {
        _unpause();
    }

    /// @notice Emergency withdrawal of all vault funds to a recipient
    /// @dev Only callable by owner when paused. Used in emergencies only.
    /// @param to Recipient address
    function emergencyWithdraw(address to) external onlyOwner whenPaused {
        if (to == address(0)) revert InvalidRecipient();

        uint256 balance = address(this).balance;
        _totalDeposited = 0;

        (bool success, ) = payable(to).call{value: balance}("");
        if (!success) revert TransferFailed();

        emit EmergencyWithdraw(to, balance);
    }
}
