pragma solidity 0.7.0;

import "./IERC20.sol";
import "./IMintableToken.sol";
import "./IDividends.sol";
import "./SafeMath.sol";

contract Token is IERC20, IMintableToken, IDividends {
  // ------------------------------------------ //
  // ----- BEGIN: DO NOT EDIT THIS SECTION ---- //
  // ------------------------------------------ //
  using SafeMath for uint256;
  uint256 public totalSupply;
  uint256 public decimals = 18;
  string public name = "Test token";
  string public symbol = "TEST";
  mapping (address => uint256) public balanceOf;
  // ------------------------------------------ //
  // ----- END: DO NOT EDIT THIS SECTION ------ //
  // ------------------------------------------ //

  mapping (address => mapping (address => uint256)) private _allowances;
  mapping (address => uint256) private _dividends;
  address[] private _holders;
  mapping (address => uint256) private _holderIndex;
  mapping (address => bool) private _isHolder;

  // IERC20

  function allowance(address owner, address spender) external view override returns (uint256) {
    return _allowances[owner][spender];
  }

  function transfer(address to, uint256 value) external override returns (bool) {
    _transfer(msg.sender, to, value);
    return true;
  }

  function approve(address spender, uint256 value) external override returns (bool) {
    _allowances[msg.sender][spender] = value;
    return true;
  }

  function transferFrom(address from, address to, uint256 value) external override returns (bool) {
    _allowances[from][msg.sender] = _allowances[from][msg.sender].sub(value);
    _transfer(from, to, value);
    return true;
  }

  function _transfer(address from, address to, uint256 value) private {
    balanceOf[from] = balanceOf[from].sub(value);
    balanceOf[to] = balanceOf[to].add(value);

    _updateHolder(from);
    _updateHolder(to);
  }

  function _updateHolder(address account) private {
    if (balanceOf[account] > 0) {
      if (!_isHolder[account]) {
        _isHolder[account] = true;
        _holders.push(account);
        _holderIndex[account] = _holders.length;
      }
    } else {
      if (_isHolder[account]) {
        _isHolder[account] = false;
        uint256 index = _holderIndex[account];
        uint256 lastIndex = _holders.length;
        if (index != lastIndex) {
          address lastHolder = _holders[lastIndex - 1];
          _holders[index - 1] = lastHolder;
          _holderIndex[lastHolder] = index;
        }
        _holders.pop();
        delete _holderIndex[account];
      }
    }
  }

  // IMintableToken

  function mint() external payable override {
    require(msg.value > 0, "no ETH supplied");
    balanceOf[msg.sender] = balanceOf[msg.sender].add(msg.value);
    totalSupply = totalSupply.add(msg.value);

    _updateHolder(msg.sender);
  }

  function burn(address payable dest) external override {
    uint256 amount = balanceOf[msg.sender];
    balanceOf[msg.sender] = 0;
    totalSupply = totalSupply.sub(amount);

    _updateHolder(msg.sender);

    dest.transfer(amount);
  }

  // IDividends

  function getNumTokenHolders() external view override returns (uint256) {
    return _holders.length;
  }

  function getTokenHolder(uint256 index) external view override returns (address) {
    if (index == 0 || index > _holders.length) {
      return address(0);
    }
    return _holders[index - 1];
  }

  function recordDividend() external payable override {
    require(msg.value > 0, "no ETH supplied");

    uint256 supply = totalSupply;
    for (uint256 i = 0; i < _holders.length; i++) {
      address holder = _holders[i];
      uint256 share = msg.value.mul(balanceOf[holder]).div(supply);
      _dividends[holder] = _dividends[holder].add(share);
    }
  }

  function getWithdrawableDividend(address payee) external view override returns (uint256) {
    return _dividends[payee];
  }

  function withdrawDividend(address payable dest) external override {
    uint256 amount = _dividends[msg.sender];
    _dividends[msg.sender] = 0;
    dest.transfer(amount);
  }
}
