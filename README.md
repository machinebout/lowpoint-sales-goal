# Lowpoint Sales Goal

How many leads do you need to hit your revenue goal? Write the goal, your average deal size and the share of people that move from one stage to the next in a `salesgoal` code block, and the plugin works backwards: deals, proposals, calls and leads you need in total, per month and per week. Compare what if cases (bigger deals, better proposals, every stage a bit better) in one table.

![Lowpoint Sales Goal](images/screenshot.png)

## Quick start

Run the command **Lowpoint Sales Goal: Insert a sales goal calculator**, or write:

````
```salesgoal
currency: USD
goal: 120000
months: 12
deal size: 2500
won: 10000
stage | Leads | 30%
stage | Calls | 50%
stage | Proposals | 40%
scenario | Bigger deals | deal size +20%
scenario | Better proposals | Proposals 55%
scenario | Everything a bit better | all stages +5%
```
````

## Block format

| Line | Meaning |
| --- | --- |
| `goal: 120000` | Revenue you want in the period (required) |
| `deal size: 2500` | Average value of one won deal or sale (required) |
| `months: 12` | Length of the period (default 12) |
| `won: 10000` | Optional: revenue already closed in this period |
| `weeks per month: 4.33` | Used for the per week numbers (default 4.33) |
| `stage \| Leads \| 30%` | One line per stage, top to bottom: the share that moves on to the next stage. The last stage's share is the share that becomes a won deal |
| `scenario \| name \| changes` | Comma separated: `deal size +20%` scales, `deal size 3000` sets, `goal +10000` adds, `Proposals 55%` sets a stage, `Calls +10%` adds points, `all stages +5%` adds points to every stage |

Lines starting with `#` and text after ` #` are comments.

## How it calculates

Deals needed = (goal minus already won) / deal size, rounded up. Then from the bottom stage up: needed = next stage / share that moves on, rounded up. Per month = total / months, per week = per month / weeks per month. The overall rate (all shares multiplied) shows what one lead is worth on average.

## Lowpoint Pro (optional, paid)

The calculator is free and complete. [Lowpoint Pro](https://machinebout.gumroad.com/l/lowpoint-pro-obsidian) (US$12, one time) adds two buttons under each block: **Copy as Markdown** (summary, funnel table and cases, ready to paste into a weekly plan or a team update) and **Export CSV** (saves the funnel table next to your note for Excel or Google Sheets). The same key works in every Lowpoint plugin (Cash Flow, Runway, Break Even, MRR, Rate, Hire, Price) and includes 9 ready money notes. Without a key the buttons only explain Pro.

To turn Pro on, paste your key in Settings > Lowpoint Sales Goal and press Verify.

## Privacy and network use

Everything is calculated in your vault. The plugin collects nothing, has no telemetry and needs no account. It makes exactly one kind of network request: when YOU press Verify for a Lowpoint Pro license key, the key and the product id are sent to Gumroad's license API (`https://api.gumroad.com/v2/licenses/verify`) to confirm the purchase. Nothing else is ever sent.

## Related

Other free Lowpoint plugins: [Lowpoint Price](https://community.obsidian.md/plugins/lowpoint-price) (price increase or discount), [Lowpoint Cash Flow](https://community.obsidian.md/plugins/lowpoint-cash-flow) (13 week cash forecast), [Lowpoint Runway](https://community.obsidian.md/plugins/lowpoint-runway) (runway and burn rate), [Lowpoint Break Even](https://community.obsidian.md/plugins/lowpoint-break-even) (break even point), [Lowpoint MRR](https://community.obsidian.md/plugins/lowpoint-mrr) (subscription revenue), [Lowpoint Rate](https://community.obsidian.md/plugins/lowpoint-rate) (freelance rate), [Lowpoint Hire](https://community.obsidian.md/plugins/lowpoint-hire) (cost of a new hire).

## License

MIT

## Support

This plugin is free and stays free. If it saves you time, you can leave a tip of any amount here: https://machinebout.gumroad.com/l/support-obsidian-plugins . A tip unlocks nothing; it helps pay for fixes and new features.
