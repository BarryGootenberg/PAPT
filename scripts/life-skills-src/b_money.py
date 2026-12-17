import sys; sys.path.insert(0, '/home/claude/gen')
from lsgen import *
CFPB = lambda u: gov('Consumer Financial Protection Bureau', 'https://www.consumerfinance.gov', u)
FTC = lambda u: gov('FTC Consumer Advice', 'https://consumer.ftc.gov', u)
IRS = lambda u: gov('IRS', 'https://www.irs.gov', u)
FDIC = lambda u: gov('FDIC', 'https://www.fdic.gov', u)
EDU = "This explains how it works. It's not advice on what to buy or invest in."

# ---------------- stars on skills already live
add_stars('money.coins', [
  V('count-20', 'Count Mixed Cash to $20', '3-5', 'coins.svg', [
    Q("A $10, a $5, two $1s, and 3 quarters. Total?", "Count bills biggest first: 10, 15, 16, 17. Then coins: 75 cents.", "Total:", "$17.75", ["$16.25", "$18.00"], "Biggest bills first, then coins.", st='all-four'),
    T("Fast counting habit.", "Sort by type, count bills big to small, then coins big to small.", "Order the count", ["Sort bills and coins", "Count bills biggest first", "Add quarters, dimes, nickels", "Add pennies last"], st='making-change'),
  ]),
])
add_stars('money.needs-wants', [
  V('wait-rule', 'The 24-Hour Rule', '3-5', 'checklist.svg', [
    Q("You see cool sneakers you didn't plan to buy.", "Wait 24 hours, or 72 for bigger stuff. If you still want it, plan for it.", "Impulse buy? Try:", "Wait 24 hours first", ["Buy it before it's gone", "Buy two"], "Wanting usually fades."),
    Q("'Only 2 left! Sale ends in 10 minutes!' is designed to...", "Rush you so you don't think it through.", "Countdown timers:", "Rush you to buy", ["Help you save", "Are always true"], "Pressure is a sales trick."),
  ]),
])
add_stars('money.unit-price', [
  V('cost-per-use', 'Cost-Per-Use + Store Brands', '6-8', 'price-tag.svg', [
    Q("$80 shoes worn 200 times or $30 shoes worn 20 times?", "Cost per use: $80/200 = $0.40, $30/20 = $1.50. The pricier pair is the better deal.", "Better value:", "$80 shoes worn 200 times", ["$30 shoes worn 20 times", "Same value"], "Divide price by uses.", st='compare'),
    Q("Store brand vs name brand cereal, same ingredients.", "Store brands often cost less with nearly the same ingredients. Compare labels.", "Store brands:", "Often cost less for similar stuff", ["Are always worse", "Are illegal"], "Check the ingredient list.", st='winner'),
  ]),
])
add_stars('money.credit-interest', [
  V('compound', 'Compound Interest: Friend or Foe', '9-12', 'paper-form.svg', [
    Q("Compound interest means...", "You earn (or owe) interest on past interest too, so it snowballs over time.", "Compound interest:", "Interest on interest, it snowballs", ["Interest that never changes", "A bank fee"], "Saving: helps you. Debt: hurts you."),
    Q("Fixed rate vs variable rate?", "Fixed stays the same. Variable can go up or down with the market.", "A variable rate:", "Can change over time", ["Never changes", "Is always zero"], "Know which you have."),
  ]),
  V('secured', 'Secured vs Unsecured Cards', '9-12', 'paper-form.svg', [
    Q("A secured credit card...", "Uses a cash deposit as your limit. It's a common way to start building credit.", "Secured card:", "Backed by your own deposit", ["Free money", "A debit card"], "Pay in full each month."),
    Q("Best habit with any credit card?", "Pay the full statement balance on time every month.", "Best habit:", "Pay the full balance on time", ["Pay the minimum forever", "Skip months"], "That avoids interest."),
  ]),
])
add_stars('money.paycheck-budget', [
  V('check-in', '15-Minute Money Check-In', '9-12', 'checklist.svg', [
    T("Once a month, 15 minutes.", "Check balances, look for wrong charges, compare spending to your plan, adjust next month.", "Order the check-in", ["Check account balances", "Scan for wrong or forgotten charges", "Compare spending to your plan", "Adjust next month's plan"]),
    Q("Found a $9.99 charge you don't recognize.", "Look it up, and if it's not yours, contact your bank right away.", "Unknown charge:", "Look it up, then call the bank", ["Ignore it", "Pay it again"], "Small charges can be fraud tests."),
  ]),
])

# ---------------- new skills
K('money.tips-tax', 'Restaurant Math', 'Tips, sales tax and splitting the bill', 2, 'Receipt', 'Bill Boss', '10%, double it, done.',
  'Tip time: Next family meal out, calculate a 20% tip in your head before the check comes.', [
  V('tip', 'Tip in Your Head', '6-8', 'price-tag.svg', [
    Q("Bill is $40. A 20% tip is...", "10% is $4 (move the decimal). Double it for 20%: $8.", "20% of $40:", "$8", ["$4", "$20"], "10%, then double.", st='compare'),
    Q("15% of $40?", "10% is $4, half of that is $2. Add them: $6.", "15% of $40:", "$6", ["$15", "$4"], "10% plus half of 10%.", st='winner'),
  ]),
  V('tax', 'Sales Tax Before the Register', '6-8', 'price-tag.svg', [
    Q("Price tag says $20. With 7% sales tax you pay...", "7% of $20 is $1.40, so $21.40. Tags usually don't include tax.", "You pay:", "$21.40", ["$20.00", "$27.00"], "Florida's state rate is 6%, plus local taxes.", st='compare'),
    Q("You have exactly $20. Can you buy a $20 item?", "Not with tax. Leave room for it.", "With exactly $20:", "Not enough after tax", ["Plenty", "You get change"], "Always plan for tax.", st='winner'),
  ]),
  V('split', 'Split the Bill Fairly', '6-8', 'chat.svg', [
    Q("You had a $10 burger, friend had a $25 steak. Split evenly?", "Fair is paying for what you ordered, plus your share of tax and tip.", "Fair split:", "Each pays for what they ordered", ["Split down the middle always", "Whoever's quietest pays"], "Agree before ordering."),
    Q("Best time to agree on how to split?", "Before ordering, so nobody's surprised.", "Agree:", "Before ordering", ["After arguing", "Never"], "Easy talks first."),
  ]),
])

K('money.allowance', 'Track Your Money', 'Know where every dollar went', 1, 'Money notebook', 'Dollar Tracker', 'Write it down, every time.',
  'Money log: Track every dollar you get and spend for 2 weeks.', [
  V('log', 'Money Notebook', '3-5', 'paper-form.svg', [
    FORM("Track it.", "Write what came in and what went out. Patterns show up fast.", 'Money log', "Your money log (stays on this device)",
      [('in', 'Money in', 'Allowance $10'), ('out', 'Money out', 'Snack $2'), ('left', 'Left over', '$8')]),
    Q("Why track small spending?", "Small buys add up. $2 a day is about $60 a month.", "$2 a day adds up to about:", "$60 a month", ["$2 a month", "$600 a month"], "Little leaks sink ships."),
  ]),
])

K('money.receipts', 'Receipts + Returns', 'Keep proof, know your rights', 2, 'Receipt folder', 'Return Pro', 'No receipt, no easy return.',
  'Receipt file: Start a folder or phone album for receipts from bigger purchases.', [
  V('receipts', 'Keep Receipts', '6-8', 'paper-form.svg', [
    Q("Which receipts should you keep?", "Bigger purchases and anything with a warranty or return window.", "Keep receipts for:", "Big buys and warranty items", ["Gum", "Nothing"], "Snap a photo so it never fades."),
    Q("Store's return window is 30 days. It's day 35.", "Stores can say no after the window. Check the policy before you buy.", "Day 35:", "Store can refuse", ["They must refund", "Double refund"], "Read the policy at checkout."),
  ]),
  V('broken', 'It Arrived Broken', '9-12', 'chat.svg', [
    T("Package arrived broken.", "Take photos, contact the seller quickly, keep packaging, ask for a refund or replacement.", "Order the steps", ["Take photos right away", "Contact the seller quickly", "Keep the box and packaging", "Ask for a refund or replacement"]),
    Q("Seller won't help on a card purchase.", "You can dispute the charge with your card company.", "Next step:", "Dispute with the card company", ["Give up", "Post angry reviews only"], "Keep your records."),
  ]),
  V('warranty', 'Warranty vs Extended Warranty', '9-12', 'paper-form.svg', [
    Q("A store pushes a $60 extended warranty on a $100 item.", "Compare the cost to the chance of breakage and what's already covered by the free warranty.", "Before buying it:", "Check what's already covered", ["Always buy it", "Never read it"], "Many items come with a free warranty."),
    Q("A manufacturer warranty usually covers...", "Defects for a set time, not accidents like drops.", "It usually covers:", "Defects, not drops", ["Everything forever", "Losing it"], "Read the fine print."),
  ]),
], sources=FTC("returns, warranties, disputes"))

K('money.subscriptions', 'Subscription Traps', 'Free trials, auto-renew, clean cancels', 2, 'Calendar reminder', 'Trial Slayer', 'Set a reminder the day you sign up.',
  'Sub audit: With a parent, list every subscription your family pays for and its cost.', [
  V('trials', 'Free Trials That Auto-Renew', '6-8', 'phone-screen.svg', [
    Q("'Free 7-day trial' asks for a card.", "It'll charge automatically after 7 days unless you cancel.", "After the trial:", "It charges unless you cancel", ["It stays free forever", "It deletes itself"], "Set a reminder for day 6.", st='warning'),
    Q("Best trick when starting a trial?", "Set a calendar reminder a day before it ends.", "Trick:", "Calendar reminder before it ends", ["Hope you remember", "Use a parent's card secretly"], "Reminders save money.", st='safe'),
  ]),
  V('cancel', 'Cancel Cleanly', '6-8', 'phone-screen.svg', [
    T("Cancel a subscription.", "Go to account settings, find subscriptions, cancel, and save the confirmation.", "Order the cancel", ["Open account settings", "Find Subscriptions", "Cancel", "Screenshot the confirmation"]),
    Q("Monthly $10 or yearly $96?", "Yearly saves $24, but only if you'll use it all year.", "Yearly is better if:", "You'll use it all year", ["You might quit next month", "Always"], "Commitment saves only if you stick."),
  ]),
], sources=FTC("free trials, negative option"))

K('money.game-traps', 'Spending Traps', 'Loot boxes and buy-now-pay-later', 2, 'Game wallet', 'Trap Spotter', 'Know the real cost.',
  'Spending check: Add up what you spent on in-game items in the last 3 months.', [
  V('loot', 'Loot Boxes + Microtransactions', '6-8', 'phone-screen.svg', [
    Q("Loot boxes give random prizes for real money. That's...", "Chance-based spending, a lot like gambling. Many people spend way more than they planned.", "Loot boxes are:", "Chance-based spending", ["Guaranteed rare items", "Free"], "Set a limit first.", st='warning'),
    Q("Games use gems or coins instead of dollars because...", "It hides how much real money you're spending.", "Gems hide:", "The real dollar cost", ["Nothing", "Free stuff"], "Convert gems back to dollars.", st='message'),
  ]),
  V('bnpl', 'Buy Now, Pay Later', '9-12', 'phone-screen.svg', [
    Q("'4 easy payments of $25!'", "It's still $100, and missed payments can bring fees. Several plans at once pile up fast.", "4 payments of $25 is:", "Still $100, with possible fees", ["Only $25", "Free"], "Count the full price.", st='warning'),
    Q("Three BNPL plans going at once.", "Easy to lose track and miss payments. Only use if you'd buy it with cash today.", "Rule of thumb:", "Only if you could pay cash today", ["Stack as many as possible", "Ignore due dates"], "Payments add up.", st='safe'),
  ]),
], sources=CFPB("buy now, pay later"))

K('money.side-hustle', 'Earn Your Own Money', 'Safe side jobs, fair prices, giving back', 2, 'Cash box', 'Hustler', 'Show up, do it well, get paid.',
  'First gig: With a parent\'s okay, offer one neighbor a small job like dog walking or yard work.', [
  V('jobs', 'Safe Side Jobs', '3-5', 'checklist.svg', [
    Q("Good first side jobs for kids?", "Dog walking, pet sitting, yard work, car washing, tutoring younger kids, with a parent's okay.", "Good first job:", "Dog walking for a neighbor", ["Meeting strangers from online", "Going alone to unknown houses"], "Parents know where you are."),
    Q("Before taking any job, check with...", "A parent, so they know who, where and when.", "Check with:", "A parent", ["Nobody", "A random friend"], "Safety first, money second."),
  ]),
  V('price', 'Set a Fair Price', '6-8', 'chat.svg', [
    Q("How do you set a price for mowing a lawn?", "Check what others charge, think about time and supplies, and agree before you start.", "Set price by:", "Checking others and agreeing first", ["Charging after, by surprise", "Guessing wildly"], "Agree up front."),
    Q("Customer is unhappy with the job.", "Listen, offer to fix it, and learn for next time.", "Do this:", "Listen and offer to fix it", ["Argue", "Ghost them"], "Good service brings repeat jobs."),
  ]),
  V('give', 'Give on Purpose', '3-5', 'jar.svg', [
    Q("You earned $20. One smart way to split it?", "Some to spend, some to save, some to give to a cause you care about.", "Smart split:", "Spend, save and give", ["Spend it all today", "Hide it forever"], "Three jars work great.", st='half'),
    Q("Choosing where to donate?", "Pick a cause you care about and check that the group is real.", "Pick:", "A real cause you care about", ["Whoever texts you first", "Random links"], "Check before you give.", st='full'),
  ]),
])

K('money.checks', 'Checks, Decoded', 'Routing numbers, writing and depositing checks', 3, 'Checkbook', 'Check Writer', 'Write it in pen. Sign last.',
  'Check practice: With a parent, look at a voided check and find the routing and account numbers.', [
  V('numbers', 'Routing vs Account Number', '6-8', 'paper-form.svg', [
    Q("The 9-digit number at the bottom left of a check is...", "The routing number. It identifies the bank.", "9-digit bottom-left number:", "Routing number (the bank)", ["Your PIN", "Your phone number"], "Next comes your account number."),
    Q("Who should know your account number?", "Only people and companies you're paying or getting paid by, like an employer for direct deposit.", "Share it with:", "Only trusted payers and payees", ["Anyone who asks", "Online strangers"], "It's private."),
  ]),
  V('write', 'Write a Check', '6-8', 'paper-form.svg', [
    T("Fill it in, in pen.", "Date, who it's for, the amount in numbers, the amount in words, then sign.", "Order the check", ["Date", "Pay to the order of", "Amount in numbers", "Amount in words", "Signature"]),
    Q("Why draw a line after the amount in words?", "So nobody can add extra words to change the amount.", "The line stops:", "Anyone changing the amount", ["Ink from drying", "Nothing"], "Fill empty space."),
  ]),
  V('deposit', 'Endorse + Mobile Deposit', '9-12', 'phone-screen.svg', [
    Q("Endorsing a check means...", "Signing the back. Many banks want 'For mobile deposit only' written under it.", "Endorse by:", "Signing the back", ["Signing the front", "Tearing the corner"], "Follow your bank's app."),
    Q("After a mobile deposit, the paper check...", "Keep it a couple of weeks until the money clears, then shred it.", "Keep the check:", "Until it clears, then shred", ["Throw it away right away", "Deposit it again"], "Depositing twice is a problem."),
  ]),
], requires=['money.bank-account'])

K('money.bank-smart', 'Bank Like a Pro', 'Statements, overdrafts, banks vs credit unions', 3, 'Bank statement', 'Bank Smart', 'Read it every month.',
  'Statement look: With a parent, read one bank statement together and find one purchase you recognize.', [
  V('statement', 'Read a Statement', '9-12', 'paper-form.svg', [
    Q("What do you look for on a monthly statement?", "Charges you don't recognize, fees, and that deposits showed up.", "Look for:", "Unknown charges and fees", ["Nothing", "Only the logo"], "Catch problems early."),
    Q("An overdraft happens when...", "You spend more than you have and the bank covers it, often with a fee.", "Overdraft:", "Spending more than you have", ["Free bonus money", "Interest you earn"], "You can often turn overdraft off."),
  ]),
  V('bank-cu', 'Bank vs Credit Union', '9-12', 'checklist.svg', [
    Q("A credit union is...", "A member-owned nonprofit bank. Often lower fees, but fewer branches.", "Credit union:", "Member-owned, often lower fees", ["A government office", "A type of loan"], "Compare fees either way."),
    Q("FDIC or NCUA insurance means...", "Deposits are protected up to $250,000 per depositor, per bank, per ownership type, if the bank fails.", "It protects deposits:", "Up to $250,000 per depositor", ["Without any limit", "Only on Sundays"], "Look for the logo."),
  ]),
  V('apy', 'What APY Means', '9-12', 'checklist.svg', [
    Q("Savings APY of 4% vs 0.01%?", "APY is what you earn in a year. Higher APY grows your savings faster.", "Better for savings:", "4% APY", ["0.01% APY", "Same"], "Online banks often pay more."),
    Q("$1,000 at 4% APY for a year earns about...", "About $40.", "About:", "$40", ["$4", "$400"], "Rates change, check current ones."),
  ]),
], requires=['money.bank-account'], sources=FDIC("deposit insurance, overdrafts"))

K('money.emergency-fund', 'Emergency Fund', 'Money for when life happens', 3, 'Safe', 'Rainy Day Ready', 'Pay yourself first.',
  'Starter fund: Pick a starter savings goal and how much you\'ll add each week.', [
  V('starter', 'Starter Emergency Fund', '9-12', 'jar.svg', [
    Q("A common first emergency fund goal?", "$500 to $1,000 covers many surprise costs like a car repair or phone screen.", "Starter goal:", "$500 to $1,000", ["$5", "$1 million"], "Start small, build up.", st='empty'),
    Q("Emergency money should be...", "In a separate savings account you don't touch for wants.", "Keep it:", "Separate, for emergencies only", ["In your wallet", "Spent on sales"], "Out of sight, ready to use.", st='half'),
  ]),
  V('months', '3-6 Months of Expenses', '9-12', 'checklist.svg', [
    Q("As an adult, a full emergency fund covers about...", "3 to 6 months of basic expenses in case of a job loss.", "Full fund:", "3-6 months of expenses", ["One week", "10 years"], "It buys you time."),
    Q("Sinking funds are...", "Small savings buckets for expected costs, like car repairs, gifts or travel.", "Sinking funds:", "Buckets for expected costs", ["Lost money", "A loan"], "Plan for known surprises."),
  ]),
], requires=['money.save-goal'], sources=CFPB("emergency savings"))

K('money.credit-score', 'Credit Score 101', 'What it measures and how to protect it', 4, 'Credit report', 'Score Keeper', 'Pay on time. Use little. Check often.',
  'Learn the score: Ask a parent what helps or hurts a credit score.', [
  V('score', 'What a Credit Score Is', '9-12', 'paper-form.svg', [
    Q("Credit scores usually range...", "From 300 to 850. Higher means lenders see you as lower risk.", "Range:", "300 to 850", ["0 to 100", "A to F"], "It affects loans, rent and more."),
    Q("Biggest factor in most scores?", "Payment history: paying on time, every time.", "Biggest factor:", "Paying on time", ["Your favorite color", "How much you earn"], "Others: utilization, age, mix, inquiries."),
  ]),
  V('utilization', 'Keep Utilization Low', '9-12', 'paper-form.svg', [
    Q("$1,000 credit limit. Keep your balance under...", "Under 30%, so under $300. Under 10% is even better.", "Keep balance under:", "$300", ["$999", "$1,500"], "Low use looks responsible."),
    Q("Maxing out a card hurts because...", "High utilization looks risky to lenders.", "Maxing out:", "Looks risky", ["Raises your score", "Doesn't matter"], "Pay down before the statement."),
  ]),
  V('report-freeze', 'Free Report + Credit Freeze', '9-12', 'phone-screen.svg', [
    Q("Where do you get your free credit reports?", "AnnualCreditReport.com is the official free site.", "Official free site:", "AnnualCreditReport.com", ["A random ad", "A text link"], "Check for accounts you didn't open."),
    Q("A credit freeze does what?", "Stops new accounts from being opened in your name. Free, and you can lift it any time.", "A freeze:", "Blocks new accounts in your name", ["Lowers your score", "Costs $500"], "Great against identity theft."),
  ]),
], requires=['money.credit-interest'], sources=CFPB("credit scores, reports, freezes"))

K('money.car-costs', 'Car Money', 'Loans, loan length, lease vs buy', 4, 'Car key', 'Deal Reader', 'Look at total cost, not monthly.',
  'Car math: With a parent, look at a car ad and find the price, APR and loan length.', [
  V('loan', 'Read a Car Loan', '9-12', 'paper-form.svg', [
    Q("The most important number on a loan offer?", "Total cost: principal plus all interest. A low monthly payment can hide a huge total.", "Most important:", "Total cost", ["The monthly payment only", "The car color"], "APR shows the yearly cost of borrowing."),
    Q("72-month loan vs 48-month loan, same rate.", "The longer loan has lower monthly payments but more total interest.", "Longer loan:", "Costs more total interest", ["Costs less total", "Same total"], "Shorter usually costs less overall."),
  ]),
  V('lease-buy', 'Lease vs Buy', '9-12', 'checklist.svg', [
    Q("Leasing a car means...", "Renting it for a few years, with mileage limits, then giving it back.", "Leasing:", "Renting long-term with mileage limits", ["Owning it forever", "Free"], "You don't own it at the end."),
    Q("Buying a used reliable car means...", "Higher payments sometimes, but you own it and can keep it for years.", "Buying:", "You own it", ["You give it back", "No costs ever"], "Don't forget insurance and gas."),
  ]),
], requires=['money.credit-interest'], sources=CFPB("auto loans"))

K('money.loans', 'Borrowing Smart', 'Student loans and loans to avoid', 4, 'Loan papers', 'Borrow Wise', 'Free money first, borrow last.',
  'College money talk: With a parent, look up the FAFSA on StudentAid.gov together.', [
  V('student', 'Student Loan Basics', '9-12', 'paper-form.svg', [
    Q("Federal subsidized loans are different because...", "The government pays the interest while you're in school.", "Subsidized:", "Interest paid while in school", ["No interest ever", "Private bank only"], "Unsubsidized grows interest the whole time."),
    Q("Before any loan, look for...", "Free money first: grants and scholarships, through the FAFSA.", "First look for:", "Grants and scholarships", ["The biggest loan", "Payday loans"], "Borrow only what you need."),
  ]),
  V('predatory', 'Payday + Title Loans', '9-12', 'checklist.svg', [
    Q("Payday loans often have yearly rates around...", "Hundreds of percent. They can trap people in debt cycles.", "Payday loan rates:", "Hundreds of percent a year", ["0%", "1%"], "Avoid them."),
    Q("A title loan uses...", "Your car as collateral. Miss payments and you can lose the car.", "Title loans risk:", "Losing your car", ["Nothing", "Your phone"], "Look for safer options."),
  ]),
], requires=['money.credit-interest'], sources=gov('StudentAid.gov', 'https://studentaid.gov', 'loan types, FAFSA'))

K('money.tax-types', 'Tax Types', 'Federal vs state, W-2 vs 1099, free filing', 4, 'Tax folder', 'Tax Pro', 'Florida: no state income tax.',
  'Tax talk: Ask a parent which tax forms come in the mail each year.', [
  V('levels', 'Federal, State, Local', '9-12', 'paper-form.svg', [
    Q("Florida state income tax?", "Florida has no state income tax. You still pay federal income tax.", "Florida state income tax:", "None", ["10%", "Same as federal"], "Sales tax still applies."),
    Q("Sales tax goes to...", "State and local governments, added at the register.", "Sales tax goes to:", "State and local governments", ["The store owner", "Your bank"], "It's separate from income tax."),
  ]),
  V('w2-1099', 'W-2 vs 1099 Income', '9-12', 'paper-form.svg', [
    Q("A W-2 employee...", "Has taxes taken out of each paycheck by the employer.", "W-2 means:", "Taxes withheld from pay", ["No taxes ever", "You're the boss"], "You get a W-2 form each year."),
    Q("Freelance 1099 income has no taxes taken out. A common habit:", "Set aside about 25-30% for taxes.", "Set aside about:", "25-30%", ["0%", "90%"], "Self-employment tax applies too."),
  ]),
  V('forms-free', 'Forms + Free Filing', '9-12', 'paper-form.svg', [
    Q("Form 1099-INT reports...", "Interest you earned, like from a savings account. 1099-NEC reports freelance pay.", "1099-INT:", "Interest earned", ["Your grades", "Rent"], "Keep forms in a tax folder."),
    Q("Simple tax return, low income. Pay to file?", "Many people can file free through IRS Free File. Check IRS.gov.", "Filing free:", "Check IRS Free File", ["Always costs $200", "Not allowed"], "Most people take the standard deduction."),
  ]),
], requires=['money.taxes-basics'], sources=IRS("W-2 vs 1099, Free File"))

K('money.insurance', 'Insurance, Decoded', 'Health, renters and car insurance terms', 4, 'Insurance card', 'Covered', 'Premium, deductible, copay.',
  'Card look: With a parent, find the deductible on one family insurance plan.', [
  V('health', 'Health Insurance Terms', '9-12', 'paper-form.svg', [
    Q("The premium is...", "What you pay every month to have insurance.", "Premium:", "The monthly cost", ["A prize", "What a doctor pays"], "Even if you never use it."),
    Q("The deductible is...", "What you pay before insurance starts paying most bills.", "Deductible:", "What you pay before insurance pays", ["A discount", "Your copay"], "Out-of-pocket max caps your yearly costs."),
  ]),
  V('renters', 'Renters Insurance', '9-12', 'checklist.svg', [
    Q("Renters insurance covers...", "Your stuff if it's stolen or damaged, plus liability. The landlord's policy doesn't cover your stuff.", "It covers:", "Your belongings and liability", ["The whole building", "Nothing"], "Often costs about the price of a few pizzas a month."),
    Q("Why get it if the landlord has insurance?", "The landlord's insurance covers the building, not your things.", "Because the landlord's covers:", "The building, not your stuff", ["Everything", "Your car"], "Cheap peace of mind."),
  ]),
  V('auto', 'Car Insurance + Accidents', '9-12', 'checklist.svg', [
    Q("Liability coverage pays for...", "Damage you cause to others. Collision covers your car; comprehensive covers theft, storms and more.", "Liability pays:", "Damage you cause to others", ["Your own car only", "Gas"], "Florida requires certain coverage."),
    T("Minor accident.", "Make sure everyone's safe, call police if needed, take photos, swap insurance info.", "Order the steps", ["Check everyone is safe", "Call police if needed", "Take photos", "Swap insurance info"]),
  ]),
], sources=gov('HealthCare.gov Glossary', 'https://www.healthcare.gov/glossary/', 'premium, deductible, copay'))

K('money.bills', 'Monthly Bills', 'Utilities, phone plans and roommates', 3, 'Bill organizer', 'Bill Master', 'Know every bill before move-in.',
  'Bill estimate: With a parent, look at what your home pays for electricity, water and internet in a month.', [
  V('utilities', 'Estimate Utilities', '9-12', 'checklist.svg', [
    Q("First apartment. Which bills besides rent?", "Electric, water, internet, phone, maybe gas and trash.", "Besides rent:", "Electric, water, internet", ["None", "Only Netflix"], "Ask the landlord what's included."),
    Q("Florida summer power bills are higher because...", "AC runs a lot. Budget extra for summer months.", "Higher because:", "The AC runs a lot", ["The sun charges you", "No reason"], "Thermostat habits matter."),
  ]),
  V('phone', 'Phone Plans', '9-12', 'checklist.svg', [
    Q("Prepaid vs postpaid?", "Prepaid: pay first, no contract. Postpaid: monthly bill, often with a phone payment plan.", "Prepaid:", "Pay first, no contract", ["Pay later with fees", "Free forever"], "Financing a phone adds a monthly payment."),
    Q("'$0 down for a new phone!' usually means...", "You pay it off monthly for 2-3 years.", "$0 down means:", "Monthly payments for years", ["Free phone", "No bill"], "Check the total."),
  ]),
  V('roommates', 'Split With Roommates', '9-12', 'chat.svg', [
    Q("Best way to split rent and utilities?", "Agree in writing who pays what and when, before move-in.", "Best way:", "Agree in writing before move-in", ["Figure it out later", "Whoever has cash"], "Clear beats awkward."),
    Q("Move-in budget includes...", "First month's rent, a security deposit, maybe last month's, plus setup costs.", "Move-in costs:", "Rent, deposit and setup", ["Just first month", "Nothing"], "Save before you sign."),
  ]),
], requires=['money.paycheck-budget'])

K('money.smart-shopping', 'Shop Smart', 'Grocery sales, pet costs, billing errors', 3, 'Shopping list', 'Deal Hunter', 'Plan around the sale.',
  'Sale plan: With a parent, plan one week of dinners around the grocery store\'s sale flyer.', [
  V('groceries', 'Meal Plan Around Sales', '6-8', 'checklist.svg', [
    T("Cheaper groceries.", "Check the weekly ad, plan meals around sales, make a list, stick to it.", "Order the plan", ["Check the weekly sale ad", "Plan meals around sales", "Write a list", "Stick to the list"]),
    Q("Shopping hungry?", "Hungry shoppers buy more snacks. Eat first.", "Shopping hungry:", "Makes you buy more", ["Saves money", "Doesn't matter"], "Eat, then shop."),
  ]),
  V('pet', 'True Cost of a Pet', '6-8', 'checklist.svg', [
    Q("Pet costs include...", "Food, vet visits, vaccines, supplies, grooming, and surprise vet bills.", "Real pet costs:", "Food, vet and surprises", ["Just the adoption fee", "Nothing"], "Budget before you adopt."),
    Q("Why save for surprise vet bills?", "Emergencies can cost hundreds or more.", "Because emergencies:", "Can cost hundreds or more", ["Are free", "Never happen"], "A pet sinking fund helps."),
  ]),
  V('billing-error', 'Fix a Billing Error by Phone', '9-12', 'chat.svg', [
    T("Wrong charge on a bill.", "Have the bill ready, stay calm, explain the error, ask for a fix, write down who you talked to.", "Order the call", ["Have the bill and account number ready", "Calmly explain the error", "Ask for a refund or fix", "Write down the name and date"]),
    Q("Rep says no. Next?", "Politely ask for a supervisor.", "Next:", "Politely ask for a supervisor", ["Yell", "Hang up and pay it"], "Calm and persistent wins."),
  ]),
])

K('money.investing-101', 'Investing 101', 'Index funds, 401(k) match, Roth IRA, inflation', 4, 'Growth chart', 'Long Game', 'Time in beats timing.',
  'Learn more: Ask a parent if their job offers a 401(k) match and how it works.', [
  V('index', 'Index Funds vs Single Stocks', '9-12', 'checklist.svg', [
    Q("An index fund is...", "A basket of many companies' stocks, so one company's crash hurts less.", "Index fund:", "A basket of many stocks", ["One company's stock", "A savings account"], "Spreading out is called diversification."),
    Q("Stock prices can...", "Go up and down. Investing has risk; money you need soon usually stays in savings.", "Stock prices:", "Go up and down", ["Only go up", "Never change"], EDU),
  ]),
  V('401k-roth', '401(k) Match + Roth IRA', '9-12', 'checklist.svg', [
    Q("Employer matches 401(k) contributions up to 4%. That means...", "If you put in 4% of pay, they add more, often up to another 4%: free money.", "A match is:", "Extra money your employer adds", ["A fee", "A loan"], "Check your plan's rules."),
    Q("A Roth IRA is...", "A retirement account funded with after-tax money that can grow tax-free under IRS rules.", "Roth IRA:", "After-tax retirement account", ["A credit card", "A checking account"], EDU),
  ]),
  V('inflation', 'Inflation', '9-12', 'checklist.svg', [
    Q("Inflation means...", "Prices rise over time, so the same cash buys less later.", "Inflation:", "Prices rise over time", ["Prices drop every year", "Balloons"], "A candy bar cost less 30 years ago."),
    Q("Cash in a drawer for 20 years...", "Buys less later because of inflation.", "Cash in a drawer:", "Loses buying power", ["Grows", "Stays the same in value"], "That's why people save and invest."),
  ]),
], safety=["How it works, not advice on what to buy."], requires=['money.credit-interest'], sources=gov('Investor.gov (SEC)', 'https://www.investor.gov', 'index funds, compound growth, retirement accounts'))

K('money.money-system', 'Money on Autopilot', 'Autopay, payment-app scams, organized files', 3, 'File box', 'System Builder', 'Automate it, check it monthly.',
  'Folder set-up: Make a folder named by year for receipts and money papers.', [
  V('autopay', 'Autopay Safely', '9-12', 'phone-screen.svg', [
    Q("Autopay helps you...", "Never miss a due date. Just make sure money's in the account first.", "Autopay:", "Prevents missed payments", ["Means you never check", "Costs extra always"], "Check your balance before due dates."),
    Q("Autopay date right before payday?", "Move it to just after payday so you don't overdraw.", "Set autopay:", "Just after payday", ["Right before payday", "Random days"], "Timing matters."),
  ]),
  V('p2p-scams', 'Zelle + Venmo Scams', '9-12', 'phone-screen.svg', [
    Q("A seller online asks you to pay by Zelle before you see the item.", "Payment apps are like cash: once sent, it's hard to get back. Only pay people you know and trust.", "Pay with these apps:", "Only people you know", ["Strangers selling deals", "Anyone who asks"], "Use protected payment methods for strangers.", st='warning'),
    Q("'Accidentally' sent you $200, please send it back.", "Could be a scam using stolen money. Contact the app's support, not the person.", "Do this:", "Contact app support", ["Send it back yourself", "Spend it"], "Let the app handle it.", st='safe'),
  ]),
  V('files', 'Organize Money Papers', '9-12', 'checklist.svg', [
    Q("Best way to name money PDFs?", "Date first: '2026-04 Pay stub.pdf.' They sort in order automatically.", "Name files:", "Date first, then what it is", ["'scan1.pdf'", "Random emojis"], "Year folders keep it tidy."),
    Q("Tax receipts go...", "In a folder for that tax year.", "Tax receipts:", "In that year's folder", ["In the trash", "Scattered everywhere"], "Easy at tax time."),
  ]),
], sources=FTC("payment app scams"))
print('money written')
