<%*
/* Insert ONE payment line at the cursor (use inside a project note's 💵 Payments section). */
const label = (await tp.system.prompt("What is this payment? (e.g. Final payment, Retainer — November)", "")) || "Payment";
const amount = Number(String((await tp.system.prompt("Amount — numbers only", "")) || "0").replace(/[^0-9.]/g, "")) || 0;
let due = (await tp.system.prompt("Due date YYYY-MM-DD (blank = none)", tp.date.now("YYYY-MM-DD"))) || "";
due = /^\d{4}-\d{2}-\d{2}$/.test(due.trim()) ? " 📅 " + due.trim() : "";
tR += `- [ ] ${label} [amount:: ${amount}]${due} #payment`;
-%>
