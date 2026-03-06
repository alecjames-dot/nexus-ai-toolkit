// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title Counter
/// @notice A simple counter contract for learning Nexus development.
///         Demonstrates state mutation, events, and access control.
/// @dev Fully EVM-compatible — no Nexus-specific code required.
contract Counter {
    /// @notice The current count value
    uint256 private _count;

    /// @notice The address that deployed this contract
    address public immutable owner;

    /// @notice Emitted when the counter is incremented
    /// @param by The address that called increment
    /// @param newCount The new count value after incrementing
    event Incremented(address indexed by, uint256 newCount);

    /// @notice Emitted when the counter is reset to zero
    /// @param by The address that called reset (must be owner)
    event Reset(address indexed by);

    /// @notice Thrown when a non-owner calls a restricted function
    /// @param caller The address that attempted the call
    error Unauthorized(address caller);

    constructor() {
        owner = msg.sender;
    }

    /// @notice Increment the counter by 1
    function increment() external {
        _count += 1;
        emit Incremented(msg.sender, _count);
    }

    /// @notice Reset the counter to zero (owner only)
    function reset() external {
        if (msg.sender != owner) revert Unauthorized(msg.sender);
        _count = 0;
        emit Reset(msg.sender);
    }

    /// @notice Get the current count
    /// @return The current counter value
    function count() external view returns (uint256) {
        return _count;
    }
}
