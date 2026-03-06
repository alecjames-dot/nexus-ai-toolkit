// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title BasicToken
/// @notice A production-ready ERC-20 token for deployment on Nexus.
///
///         Features:
///         - Standard ERC-20 transfer/approve/transferFrom
///         - Burnable (holders can burn their own tokens)
///         - ERC-2612 Permit (gasless approvals via signature)
///         - Owner-controlled minting with a hard cap
///         - Uses OpenZeppelin v5.x
///
/// @dev Deploy with:
///   BasicToken token = new BasicToken(
///     "My Token",       // name
///     "MTK",            // symbol
///     1_000_000e18,     // max supply (1M tokens)
///     msg.sender        // initial owner
///   );
contract BasicToken is ERC20, ERC20Burnable, ERC20Permit, Ownable {
    /// @notice Maximum total supply that can ever be minted
    uint256 public immutable maxSupply;

    /// @notice Thrown when a mint would exceed maxSupply
    error MaxSupplyExceeded(uint256 requested, uint256 available);

    /// @notice Thrown when attempting to mint zero tokens
    error ZeroMintAmount();

    /// @notice Emitted when new tokens are minted
    event Minted(address indexed to, uint256 amount);

    /// @param name_ Token name (e.g. "My Token")
    /// @param symbol_ Token symbol (e.g. "MTK")
    /// @param maxSupply_ Hard cap on total supply (in wei, 18 decimals)
    /// @param initialOwner Address that receives owner role
    constructor(
        string memory name_,
        string memory symbol_,
        uint256 maxSupply_,
        address initialOwner
    ) ERC20(name_, symbol_) ERC20Permit(name_) Ownable(initialOwner) {
        maxSupply = maxSupply_;
    }

    /// @notice Mint new tokens to an address
    /// @dev Only callable by owner. Reverts if mint would exceed maxSupply.
    /// @param to Recipient address
    /// @param amount Amount to mint in wei (18 decimals)
    function mint(address to, uint256 amount) external onlyOwner {
        if (amount == 0) revert ZeroMintAmount();
        uint256 available = maxSupply - totalSupply();
        if (amount > available) revert MaxSupplyExceeded(amount, available);

        _mint(to, amount);
        emit Minted(to, amount);
    }

    /// @notice Returns the number of decimals (standard 18)
    function decimals() public pure override returns (uint8) {
        return 18;
    }
}
