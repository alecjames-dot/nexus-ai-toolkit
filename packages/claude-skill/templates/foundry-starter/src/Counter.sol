// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title Counter
/// @notice A simple counter contract for learning Nexus development.
/// @dev Fully EVM-compatible — no Nexus-specific code required.
contract Counter {
    uint256 private _count;
    address public immutable owner;

    event Incremented(address indexed by, uint256 newCount);
    event Reset(address indexed by);

    error Unauthorized(address caller);

    constructor() {
        owner = msg.sender;
    }

    function increment() external {
        _count += 1;
        emit Incremented(msg.sender, _count);
    }

    function reset() external {
        if (msg.sender != owner) revert Unauthorized(msg.sender);
        _count = 0;
        emit Reset(msg.sender);
    }

    function count() external view returns (uint256) {
        return _count;
    }
}
