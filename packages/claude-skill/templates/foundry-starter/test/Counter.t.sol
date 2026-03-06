// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test, console} from "forge-std/Test.sol";
import {Counter} from "../src/Counter.sol";

contract CounterTest is Test {
    Counter public counter;
    address public owner;
    address public nonOwner;

    event Incremented(address indexed by, uint256 newCount);
    event Reset(address indexed by);

    function setUp() public {
        owner = address(this);
        nonOwner = makeAddr("nonOwner");

        counter = new Counter();
    }

    // -------------------------------------------------------------------------
    // Initial state
    // -------------------------------------------------------------------------

    function test_InitialCountIsZero() public view {
        assertEq(counter.count(), 0);
    }

    function test_OwnerIsDeployer() public view {
        assertEq(counter.owner(), owner);
    }

    // -------------------------------------------------------------------------
    // increment()
    // -------------------------------------------------------------------------

    function test_Increment() public {
        counter.increment();
        assertEq(counter.count(), 1);
    }

    function test_IncrementEmitsEvent() public {
        vm.expectEmit(true, false, false, true, address(counter));
        emit Incremented(address(this), 1);
        counter.increment();
    }

    function test_IncrementByNonOwner() public {
        vm.prank(nonOwner);
        counter.increment();
        assertEq(counter.count(), 1);
    }

    function test_MultipleIncrements() public {
        counter.increment();
        counter.increment();
        counter.increment();
        assertEq(counter.count(), 3);
    }

    /// @dev Fuzz test: incrementing N times yields count == N
    function testFuzz_IncrementNTimes(uint8 n) public {
        for (uint256 i = 0; i < n; i++) {
            counter.increment();
        }
        assertEq(counter.count(), n);
    }

    // -------------------------------------------------------------------------
    // reset()
    // -------------------------------------------------------------------------

    function test_Reset() public {
        counter.increment();
        counter.increment();
        counter.reset();
        assertEq(counter.count(), 0);
    }

    function test_ResetEmitsEvent() public {
        counter.increment();
        vm.expectEmit(true, false, false, false, address(counter));
        emit Reset(address(this));
        counter.reset();
    }

    function test_RevertWhen_NonOwnerResets() public {
        counter.increment();
        vm.prank(nonOwner);
        vm.expectRevert(abi.encodeWithSelector(Counter.Unauthorized.selector, nonOwner));
        counter.reset();
    }

    function test_ResetFromZero() public {
        // Should succeed even if count is already 0
        counter.reset();
        assertEq(counter.count(), 0);
    }
}
