const Token = artifacts.require("Token");

const SEP = "━".repeat(60);

async function main() {
  const accounts = await web3.eth.getAccounts();
  const [alice, bob, charlie, payer, receiver] = accounts;

  console.log("\n" + SEP);
  console.log("TOKEN CONTRACT — LIVE DEMO");
  console.log(SEP);

  // ── Deploy ──────────────────────────────────────────────
  const token = await Token.new();
  console.log("\nDeployed at:", token.address);
  console.log("Name:", await token.name(), " | Symbol:", await token.symbol());

  // ── 1. MINT ─────────────────────────────────────────────
  console.log("\n" + SEP);
  console.log("1. MINT — Deposit ETH, receive tokens 1:1");
  console.log(SEP);

  await token.mint({ value: 100, from: alice });
  await token.mint({ value: 50, from: bob });

  console.log("\n  Expected: Alice balance = 100");
  console.log("  Actual:   Alice balance =", (await token.balanceOf(alice)).toString());
  console.log("  Expected: Bob balance = 50");
  console.log("  Actual:   Bob balance =", (await token.balanceOf(bob)).toString());
  console.log("  Expected: TotalSupply = 150");
  console.log("  Actual:   TotalSupply =", (await token.totalSupply()).toString());

  // ── 2. TRANSFER ─────────────────────────────────────────
  console.log("\n" + SEP);
  console.log("2. TRANSFER — Move tokens between holders");
  console.log(SEP);

  await token.transfer(charlie, 25, { from: alice });

  console.log("\n  Expected: Alice = 75, Charlie = 25");
  console.log("  Actual:   Alice =", (await token.balanceOf(alice)).toString(),
              " Charlie =", (await token.balanceOf(charlie)).toString());

  try {
    await token.transfer(bob, 999, { from: charlie });
    console.log("  ACTUAL: transfer succeeded (unexpected!)");
  } catch {
    console.log("  Expected: transfer of 999 from Charlie (balance 25) REVERTS ✓");
  }

  // ── 3. DIVIDEND DISTRIBUTION ────────────────────────────
  console.log("\n" + SEP);
  console.log("3. DIVIDEND — Proportional payout to all holders");
  console.log(SEP);

  console.log("\n  Current holders:");
  const n = await token.getNumTokenHolders();
  for (let i = 1; i <= n; i++) {
    const h = await token.getTokenHolder(i);
    const b = await token.balanceOf(h);
    console.log("    Holder", i + ":", h, " —", b.toString(), "tokens");
  }

  // Alice=75, Bob=50, Charlie=25 (totalSupply=150)
  // Pay 300 ETH dividend → Alice gets 150 (50%), Bob 100 (33.3%), Charlie 50 (16.7%)
  await token.recordDividend({ value: 300, from: payer });

  console.log("\n  Recorded dividend: 300 ETH");
  console.log("  Expected: Alice dividend = 150 (75/150 = 50%)");
  console.log("  Actual:   Alice dividend =", (await token.getWithdrawableDividend(alice)).toString());
  console.log("  Expected: Bob dividend = 100 (50/150 ≈ 33.3%)");
  console.log("  Actual:   Bob dividend =", (await token.getWithdrawableDividend(bob)).toString());
  console.log("  Expected: Charlie dividend = 50 (25/150 ≈ 16.7%)");
  console.log("  Actual:   Charlie dividend =", (await token.getWithdrawableDividend(charlie)).toString());

  // ── 4. WITHDRAW DIVIDEND ────────────────────────────────
  console.log("\n" + SEP);
  console.log("4. WITHDRAW — Collect accrued dividends in ETH");
  console.log(SEP);

  const receiverPreBal = web3.utils.toBN(await web3.eth.getBalance(receiver));
  await token.withdrawDividend(receiver, { from: bob });
  const receiverPostBal = web3.utils.toBN(await web3.eth.getBalance(receiver));
  const receiverDiff = receiverPostBal.sub(receiverPreBal);

  console.log("\n  Expected: Bob withdraws 100 ETH to receiver, dividend resets to 0");
  console.log("  Actual:   Receiver got", receiverDiff.toString(), "wei (no gas cost deducted)");
  console.log("  Actual:   Bob remaining dividend =", (await token.getWithdrawableDividend(bob)).toString());

  // Alice still has her 150
  console.log("  Actual:   Alice dividend still =", (await token.getWithdrawableDividend(alice)).toString());

  // ── 5. BURN ─────────────────────────────────────────────
  console.log("\n" + SEP);
  console.log("5. BURN — Destroy tokens, get ETH back");
  console.log(SEP);

  const receiver2PreBal = web3.utils.toBN(await web3.eth.getBalance(receiver));
  await token.burn(receiver, { from: alice });
  const receiver2PostBal = web3.utils.toBN(await web3.eth.getBalance(receiver));
  const burnDiff = receiver2PostBal.sub(receiver2PreBal);

  console.log("\n  Expected: Alice burns 75 tokens → receiver gets 75 ETH back");
  console.log("  Actual:   Receiver got", burnDiff.toString(), "wei (no gas cost deducted)");
  console.log("  Expected: Alice balance = 0");
  console.log("  Actual:   Alice balance =", (await token.balanceOf(alice)).toString());
  console.log("  Expected: TotalSupply = 75");
  console.log("  Actual:   TotalSupply =", (await token.totalSupply()).toString());

  // Alice still has her dividend even after burning!
  console.log("\n  Expected: Alice dividend still = 150 (accrued before burn)");
  console.log("  Actual:   Alice dividend =", (await token.getWithdrawableDividend(alice)).toString());

  // ── 6. HOLDER TRACKING ──────────────────────────────────
  console.log("\n" + SEP);
  console.log("6. HOLDER TRACKING — Alice removed after burn");
  console.log(SEP);

  console.log("\n  Expected: holders = 2 (Bob, Charlie)");
  const remaining = await token.getNumTokenHolders();
  console.log("  Actual:   holders =", remaining.toString());
  for (let i = 1; i <= remaining; i++) {
    const h = await token.getTokenHolder(i);
    console.log("            [", i, "] ", h, " balance =", (await token.balanceOf(h)).toString());
  }

  // ── 7. FINAL STATE ──────────────────────────────────────
  console.log("\n" + SEP);
  console.log("7. FINAL STATE");
  console.log(SEP);
  console.log("\n  TotalSupply:", (await token.totalSupply()).toString());
  console.log("  Holders:", (await token.getNumTokenHolders()).toString());
  console.log("  Contract ETH:", (await web3.eth.getBalance(token.address)).toString(), "wei");
  console.log("\n" + SEP);
  console.log("ALL SCENARIOS COMPLETE");
  console.log(SEP + "\n");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
