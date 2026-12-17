import sys; sys.path.insert(0, '/home/claude/gen')
from lsgen import *

EPA = lambda used: gov('EPA', 'https://www.epa.gov', used)
ENERGY = lambda used: gov('Energy.gov / ENERGY STAR', 'https://www.energy.gov', used)
CPSC = lambda used: gov('CPSC', 'https://www.cpsc.gov', used)
TSA = lambda used: gov('TSA - Liquids Rule', 'https://www.tsa.gov/travel/security-screening/liquids-rule', used)
NEVER_MIX = "Never mix cleaning products. Some make toxic gas."

# ============================================================ merged as extra stars on skills already live
add_stars('home.make-bed', [
  V('fitted-flat', 'Fitted + Flat Sheets', '3-5', 'bed.svg', [
    P("Fitted sheet first: the one with stretchy corners.", "Hook one corner, then the opposite corner, so the sheet doesn't keep popping off.", "Which corner do you hook second?",
      ["The corner diagonally across", "The one right next to it", "It doesn't matter"], "The corner diagonally across", "Opposite corners pull the sheet tight and keep it on.", state='messy'),
    O("Flat sheet, blanket, then the fold.", "The flat sheet goes on top, nice side down, so the nice side shows when you fold it back.", "Order the layers",
      ["Fitted sheet on the mattress", "Flat sheet, nice side down", "Blanket on top", "Fold the top edge back"], state='sheet-flat'),
    H("Pillows last, right at the top.", "Fluffed pillows centered at the headboard finish the look.", '#hot-pillows', "Tap the pillows", state='blanket-up', done=['made']),
  ]),
  V('duvet', 'Duvet Cover, Burrito Style', '6-8', 'bed.svg', [
    O("The burrito trick puts a duvet cover on in a minute.", "Inside-out cover flat, insert on top, roll it all up, then flip the opening around the roll.", "Order the burrito method",
      ["Lay the cover inside out on the bed", "Lay the insert flat on top", "Roll both up from the top", "Flip the opening around the roll and unroll"], state='messy'),
    P("Why lay the cover inside out first?", "When you unroll, the cover turns right side out by itself around the insert.", "Inside out first because:",
      ["Unrolling flips it right side out", "It's easier to see stains", "Duvets go on backwards"], "Unrolling flips it right side out", "The roll does the hard part for you.", state='made'),
  ]),
])
add_stars('home.sort-laundry', [
  V('care-symbols', 'Delicates + Care Symbols', '3-5', 'laundry.svg', [
    P("The tag shows a tub with one dot. What does it mean?", "A tub means washing. Dots mean temperature: one dot is cold, more dots are warmer.", "A washtub with one dot means:",
      ["Machine wash cold", "Dry clean only", "Do not wash"], "Machine wash cold", "Tub = washing, dots = heat.", state='sorted'),
    P("A triangle with an X through it?", "A triangle is about bleach. Crossed out means no bleach at all.", "Crossed-out triangle means:",
      ["Do not bleach", "Iron on high", "Tumble dry"], "Do not bleach", "Triangle = bleach. X = don't.", state='sorted'),
    P("Where do delicates like lace or thin knits go?", "Delicates get their own pile and a gentle, cold cycle, often in a mesh bag.", "Delicates go:",
      ["In their own pile, gentle cold cycle", "With heavy jeans and towels", "In the hottest wash"], "In their own pile, gentle cold cycle", "Heavy items and hot water stretch and snag delicate fabric.", state='washer'),
  ]),
])
add_stars('home.dishes', [
  V('dishwasher', 'Load, Run, Empty a Dishwasher', '3-5', 'checklist.svg', [
    P("Where do cups and bowls go?", "Top rack, upside down, so water sprays inside and drains out.", "Cups and bowls go:",
      ["Top rack, facing down", "Bottom rack, facing up", "Anywhere they fit"], "Top rack, facing down", "Facing down lets the jets clean inside and water drain."),
    P("Big plates on the bottom rack face which way?", "Plates face the center so the spinning arm sprays their dirty side.", "Bottom-rack plates face:",
      ["Toward the middle", "Toward the door", "Stacked flat on each other"], "Toward the middle", "The spray arm is in the middle. Don't block it with a tall pan."),
    P("Sharp knives in the basket point which way?", "Knife points go down so nobody grabs a blade when unloading.", "Knives in the basket point:",
      ["Down", "Up", "Sideways"], "Down", "Points down keeps fingers safe."),
    P("Unloading: which rack first?", "Water pools on top-rack cups. Empty the bottom first so drips don't land on dry plates.", "Empty first:",
      ["The bottom rack", "The top rack", "The silverware basket"], "The bottom rack", "Top-rack drips fall on whatever is below."),
  ]),
])
add_stars('home.recycling', [
  V('compost', 'Compost Too', '3-5', 'bins.svg', [
    P("Which of these can go in a backyard compost?", "Fruit and veggie scraps, coffee grounds and eggshells break down into rich soil.", "Compost-friendly:",
      ["Banana peels and coffee grounds", "Leftover chicken and cheese", "Plastic forks"], "Banana peels and coffee grounds", "Meat and dairy attract pests and smell in a home compost.", state='start'),
    O("Three bins, three jobs.", "Clean recyclables, compostable scraps, and everything else to trash.", "Match the order of a sort",
      ["Empty and rinse containers", "Recycle clean bottles and boxes", "Compost food scraps", "Trash the rest"], state='sorted'),
  ]),
])
put_first('fixer.sew-button', V('two-hole', 'Two-Hole Button', '6-8', 'button-sew.svg', [
  H("Come up from the back through one hole.", "Starting from the back hides the knot on the inside of the shirt.", '#hot-hole-1', "Tap the hole to come up", state=['placed','two-hole'], done=['first-stitch','two-hole']),
  P("Why slip a toothpick under the button while you sew?", "It leaves a little slack so the button sits up and fits through the buttonhole.", "The toothpick spacer:",
    ["Leaves room so the button can close", "Keeps the needle sharp", "Makes the thread stronger"], "Leaves room so the button can close", "Sewn too tight, a button won't fit through its hole.", state='first-stitch'),
  O("Finish strong.", "Wrap the thread around the stitches under the button, then knot it on the back.", "Order the finish",
    ["Stitch up and down 5-6 times", "Remove the toothpick", "Wrap thread under the button", "Knot on the back"], state='knotted-back'),
]))
add_stars('fixer.tie-shoes', [
  V('loop-swoop', 'Loop, Swoop, Pull', '1-2', 'shoe.svg', [
    H("Start with the X knot, pulled snug.", "Cross the laces, tuck one under, and pull both ends tight.", '#hot-laces', "Tap the crossing point", state='untied', done=['x-knot']),
    O("One loop this time, not two.", "Make one loop, swoop the other lace around it, push it through the hole, and pull.", "Order the moves",
      ["Make one loop", "Swoop the other lace around", "Push it through the hole", "Pull both loops tight"], state='x-knot'),
    F("Pull both loops snug.", "Pull the loops out to the sides until the bow is tight.", '#pull-tight', 'up', "Pull up to tighten", state='bunny-ears', done=['tied']),
  ]),
  V('double-knot', 'Even Laces + Double Knot', '1-2', 'shoe.svg', [
    P("Before you tie, check the lace ends.", "Even ends mean even loops. Pull the lace through until both sides match.", "Before tying, make the two lace ends:",
      ["The same length", "One long, one short", "Tucked in the shoe"], "The same length", "Even ends give you even loops that don't come loose.", state='untied'),
    P("How do you make a double knot?", "Tie your bow, then tie the two loops together one more time.", "A double knot is:",
      ["Tie the two loops together once more", "Tie two separate bows", "Tie the laces around your ankle"], "Tie the two loops together once more", "The extra knot keeps bows from slipping all day.", state='tied'),
  ]),
])
add_stars('home.iron-shirt', [
  V('steamer', 'Use a Garment Steamer', '9-12', 'ironing.svg', [
    P("How do you hold the steamer head?", "Keep it moving, a little off the fabric, and always pointed away from your hand.", "Steaming safely means:",
      ["Keep it moving, pointed away from skin", "Steam the shirt while wearing it", "Hold it still on one spot"], "Keep it moving, pointed away from skin", "Steam burns fast. Never steam clothes someone is wearing.", state='wrinkled'),
    O("Steam from the top down.", "Hang the shirt, pull the fabric gently tight, and steam in slow downward strokes.", "Order the steps",
      ["Fill and heat the steamer", "Hang the shirt", "Pull fabric gently tight", "Steam top to bottom"], state='body'),
  ]),
])
add_stars('fixer.toolbox', [
  V('tape-measure', 'Read a Tape Measure', '3-5', 'toolbox.svg', [
    H("Grab the tape measure.", "Each inch splits into halves, quarters, eighths and sixteenths. Longer lines are bigger fractions.", '#hot-tape', "Tap the tape measure", state='open'),
    P("Between 3 and 4 inches, the longest line is...", "The longest line in the middle of an inch is the half mark.", "The longest mark between two inches is:",
      ["1/2 inch", "1/16 inch", "1 foot"], "1/2 inch", "Half is longest, then quarters, then eighths, then sixteenths.", state='open'),
    P("Why does the metal hook at the end wiggle?", "It slides exactly its own thickness so pushing or hooking both measure true.", "The loose hook is:",
      ["On purpose, for accurate measuring", "Broken, so tighten it", "Just for decoration"], "On purpose, for accurate measuring", "Don't bend or 'fix' it. The wiggle is the design.", state='open'),
  ]),
  V('starter-kit', 'Build a Starter Toolbox', '6-8', 'toolbox.svg', [
    P("Which set makes a solid starter toolbox?", "A few good basics fix most things around a home.", "Pick the best starter set:",
      ["Hammer, two screwdrivers, pliers, tape measure, level", "Only a hammer", "Ten kinds of glue"], "Hammer, two screwdrivers, pliers, tape measure, level", "These handle hanging, tightening, measuring and leveling.", state='open'),
    P("Where do tools go when you're done?", "A tool you can't find is a tool you don't have.", "After a job, tools go:",
      ["Back in the box, same spot", "Wherever you used them", "In your backpack"], "Back in the box, same spot", "Same spot every time means you find it fast next time.", state='open'),
  ]),
])
add_stars('fixer.light-bulb', [
  V('pick-bulb', 'Pick the Right Bulb', '6-8', 'lamp.svg', [
    P("The box says 800 lumens. What do lumens measure?", "Lumens tell you brightness. About 800 lumens matches an old 60-watt bulb.", "Lumens measure:",
      ["How bright the bulb is", "How hot it gets", "How long the box is"], "How bright the bulb is", "Watts measure power used. Lumens measure light.", state=['off', 'label']),
    P("You want a cozy, yellow light. Which number?", "Kelvin is the color. Low numbers look warm and yellow, high numbers look bright white-blue.", "Warm, cozy light is around:",
      ["2700K", "5000K", "9000K"], "2700K", "2700K is warm. 5000K looks like daylight.", state=['on', 'tight']),
  ]),
])
add_stars('fixer.breaker-water', [
  V('tripped', 'Tripped Breaker: Get an Adult', '9-12', 'utility.svg', [
    P("Lights went out in one room only. What probably happened?", "One dead room usually means its breaker tripped from too many things plugged in.", "One room lost power. Likely cause:",
      ["A tripped breaker on that circuit", "The whole city lost power", "The light bulbs all died at once"], "A tripped breaker on that circuit", "One circuit out points to one breaker.", state='overview'),
    O("Your part: find, unplug, tell.", "Unplug things in that room, then get an adult to reset the breaker. If it trips again, call an electrician.", "Order what happens",
      ["Unplug devices in that room", "Tell an adult which room is out", "The adult resets the breaker", "If it trips again, call an electrician"], state='panel-labeled'),
  ]),
  V('gas', 'Smell Gas? Get Out', '9-12', 'utility.svg', [
    P("You smell rotten eggs in the house. What first?", "Gas companies add that smell so leaks get noticed. Leave right away.", "Rotten-egg smell inside:",
      ["Everyone out now, call 911 or the gas company from outside", "Flip on lights to look for it", "Light a candle to cover the smell"], "Everyone out now, call 911 or the gas company from outside", "A spark from a switch or flame can ignite gas.", state='overview'),
    P("Who turns the gas off at the meter?", "Only adults or the gas company handle the gas shutoff. Your job is to know where the meter is.", "The gas shutoff is handled by:",
      ["An adult or the gas company", "Any kid who finds it", "Nobody ever"], "An adult or the gas company", "Turning gas back on takes a pro to do safely.", state='overview'),
  ]),
])

# ============================================================ new skills: cleaning & home care
write(S('home.stain-rescue', 'Stain Rescue', 'Grass, grease, ink: gone before they set', 2, ('stain-kit', 'Stain rescue kit'), 'Stain Slayer', 'Treat fast, never dry it in.',
  ('Pre-treat one stain', 'Find one stained shirt and pre-treat it the right way before it goes in the wash.'), [
  V('grass', 'Grass Stain', '3-5', 'laundry.svg', [
    P("Grass on your jeans. What's step one?", "Rub a little laundry detergent into the stain and let it sit for 15 minutes before washing.", "First move on a grass stain:",
      ["Rub in detergent and let it sit", "Throw it in a hot dryer", "Scrub it with dirt"], "Rub in detergent and let it sit", "Pre-treating breaks the stain up before the wash.", state='piles'),
    P("The stain is still there after washing. Now what?", "Heat locks stains in forever. Treat and wash again before it ever goes in the dryer.", "Stain survived the wash:",
      ["Treat again, skip the dryer", "Put it in the dryer anyway", "Throw the jeans out"], "Treat again, skip the dryer", "The dryer's heat sets stains permanently.", state='washer'),
  ]),
  V('grease', 'Grease or Oil Stain', '6-8', 'laundry.svg', [
    O("Oil from pizza dripped on your shirt.", "Blot, soak up the oil with cornstarch or baking soda, then work in dish soap.", "Order the grease rescue",
      ["Blot extra oil with a paper towel", "Cover with cornstarch, wait 15 min", "Brush it off, rub in dish soap", "Wash in the warmest water the tag allows"], state='piles'),
    P("Why dish soap on a grease stain?", "Dish soap is made to break up grease on pans, and it does the same on fabric.", "Dish soap works because:",
      ["It breaks up grease", "It makes the shirt smell good", "It bleaches the color"], "It breaks up grease", "Grease-cutting soap lifts oil water alone can't.", state='washer'),
  ]),
  V('ink', 'Pen Ink Stain', '6-8', 'laundry.svg', [
    P("Pen leaked on your sleeve. Rub or blot?", "Rubbing spreads ink wider. Blot gently with a paper towel underneath.", "Fresh ink: you should",
      ["Blot it, don't rub", "Rub hard with your thumb", "Add water and scrub"], "Blot it, don't rub", "Blotting lifts ink. Rubbing pushes it around.", state='piles'),
    P("What lifts ballpoint ink at home?", "A little alcohol-based hand sanitizer dabbed on the spot dissolves ballpoint ink. Blot, then wash.", "Dab on a ballpoint ink stain:",
      ["Hand sanitizer, then blot", "Ketchup", "Hot iron"], "Hand sanitizer, then blot", "The alcohol breaks the ink up so it can be blotted out.", state='washer'),
  ]),
], safety=["Test any treatment on a hidden spot first."], requires=['home.sort-laundry']))

write(S('home.hand-wash', 'Sweater Care', 'Hand-wash delicates and kill the fuzz balls', 3, ('sweater-shelf', 'Folded sweater stack'), 'Knit Keeper', 'Cool water. Roll, never wring.',
  ('Fuzz patrol', 'Find one pilled sweater or hoodie and de-fuzz it on a flat surface.'), [
  V('hand-wash', 'Hand-Wash a Sweater', '6-8', 'sink.svg', [
    P("Water temperature for a wool or knit sweater?", "Hot water shrinks and felts wool. Cool water with gentle soap is safe.", "Hand-wash a sweater in:",
      ["Cool water with gentle soap", "The hottest water", "Bleach water"], "Cool water with gentle soap", "Heat and rubbing shrink knits.", state='soapy'),
    O("No wringing. Ever.", "Squeeze gently, roll it in a towel to press water out, then dry it flat.", "Order the steps",
      ["Swish gently, soak 10 minutes", "Rinse in cool water", "Roll in a towel to squeeze water out", "Dry flat on a towel"], state='rinsed'),
  ]),
  V('de-pill', 'De-Pill a Sweater', '6-8', 'checklist.svg', [
    P("Best tool for fuzz balls?", "A fabric shaver or sweater comb lifts pills without cutting threads.", "Remove pills with:",
      ["A fabric shaver or sweater comb", "Scissors stabbing at it", "Pulling them off by hand"], "A fabric shaver or sweater comb", "Pulling pills stretches the yarn and makes more of them."),
    P("How should the sweater lie?", "Flat and smooth on a table so the shaver glides without catching.", "While de-pilling, the sweater lies:",
      ["Flat and smooth on a table", "Balled up in your lap", "On your body"], "Flat and smooth on a table", "Flat fabric is easier and safer to shave."),
  ]),
], requires=['home.sort-laundry']))

write(S('home.washer-care', 'Clean the Washer', 'Kill the funky smell hiding in the door seal', 3, ('fresh-washer', 'Fresh washer seal'), 'Fresh Drum', 'Wipe the seal, leave it open.',
  ('Seal check', 'With a parent, peel back the rubber door seal on your washer and wipe out any gunk.'), [
  V('gasket-drum', 'Seal + Drum Clean', '6-8', 'laundry.svg', [
    P("Front-loader smells musty. Where's the gunk hiding?", "Water and lint get trapped in the folds of the rubber door seal.", "Musty smell usually comes from:",
      ["The rubber door seal folds", "The power cord", "The detergent box"], "The rubber door seal folds", "Wipe inside the folds with warm soapy water.", state='washer'),
    O("Clean it, then keep it fresh.", "Wipe the seal, run the washer's clean cycle as the manual says, then leave the door open to dry.", "Order the clean",
      ["Wipe the seal folds", "Pull out lint and stray socks", "Run the clean cycle per the manual", "Leave the door open to dry"], state='washer'),
  ]),
], safety=[NEVER_MIX], requires=['home.run-laundry']))

write(S('home.kitchen-shine', 'Kitchen Shine', 'Sticky cabinets and smudgy steel, sorted', 2, ('microfiber', 'Microfiber cloth'), 'Shine Crew', 'Top down, with the grain.',
  ('Wipe one cabinet', 'Wipe the handles and doors of the kitchen cabinets you use most with warm soapy water.'), [
  V('cabinets', 'Wipe Cabinet Doors', '3-5', 'checklist.svg', [
    P("What do you wipe sticky cabinet doors with?", "A soft cloth with warm water and a drop of dish soap cuts the grease from cooking.", "Wipe cabinets with:",
      ["Warm water and a drop of dish soap", "A soaking wet sponge", "Scratchy steel wool"], "Warm water and a drop of dish soap", "Dripping water and scrubbers damage the finish."),
    O("Work top to bottom.", "Dirty drips fall downward, so start high and finish low, then dry.", "Order the wipe-down",
      ["Handles and top doors", "Lower doors", "Dry with a clean towel"], items=["Dry with a clean towel", "Handles and top doors", "Lower doors"]),
  ]),
  V('stainless', 'Polish Stainless Steel', '6-8', 'checklist.svg', [
    P("Stainless steel has tiny lines. How do you wipe?", "Wipe along the lines, called the grain, to avoid streaks.", "Wipe stainless steel:",
      ["Along the grain", "In circles", "Against the grain"], "Along the grain", "Going with the grain hides streaks."),
    P("Best cloth for stainless?", "Microfiber grabs fingerprints without scratching.", "Use:",
      ["A soft microfiber cloth", "A scouring pad", "Paper towels with sand"], "A soft microfiber cloth", "Scratchy pads leave permanent marks."),
  ]),
], safety=[NEVER_MIX]))

write(S('home.floors', 'Floor Pro', 'Sweep, vacuum and mop like you mean it', 2, ('broom', 'Broom + dustpan'), 'Floor Boss', 'Short strokes, clean edges.',
  ('Sweep the kitchen', 'Sweep the kitchen floor into one pile and get every crumb into the dustpan, no line left.'), [
  V('sweep', 'Sweep With No Line', '3-5', 'checklist.svg', [
    P("Where do you sweep toward?", "Short strokes push everything into one pile in the middle of the room.", "Sweep crumbs:",
      ["Into one pile", "Under the fridge", "Everywhere at once"], "Into one pile", "One pile is easy to pick up."),
    P("A dust line stays behind the dustpan. Fix?", "Step back, pull the dustpan back a little, and sweep the line in again. Repeat until it's gone.", "Beat the dust line by:",
      ["Pulling the pan back and sweeping again", "Ignoring it", "Blowing on it"], "Pulling the pan back and sweeping again", "A couple of small passes gets every bit."),
  ]),
  V('vacuum', 'Vacuum + Edges', '3-5', 'checklist.svg', [
    O("Before you start the vacuum.", "Pick up socks, cords and small toys so the vacuum doesn't eat them.", "Order the vacuum job",
      ["Pick up small stuff from the floor", "Vacuum open areas in slow rows", "Switch to the crevice tool for edges"]),
    P("The skinny attachment is called...", "The crevice tool reaches corners and along walls where the big head can't.", "For edges and corners use:",
      ["The crevice tool", "The power cord", "Your hand"], "The crevice tool", "Edges are where dust collects most."),
  ]),
  V('mop', 'Mop Wood vs Tile', '6-8', 'checklist.svg', [
    P("Mopping a wood floor. How wet should the mop be?", "Standing water seeps into wood and warps it. Use a damp, well-wrung mop.", "On hardwood, the mop should be:",
      ["Just damp, wrung out well", "Dripping wet", "Totally dry"], "Just damp, wrung out well", "Wood swells and stains from too much water."),
    O("Mop yourself out of the room, not into a corner.", "Start in the far corner and back toward the door so you don't walk on the wet floor.", "Order the mop job",
      ["Sweep or vacuum first", "Start in the far corner", "Work backward to the door", "Let it dry before walking"]),
  ]),
], speed=('Sweep one room', 120)))

write(S('home.vacuum-care', 'Vacuum Filter Care', 'Make the vacuum suck again', 3, ('filter', 'Clean vacuum filter'), 'Suction Saver', 'Empty, tap, dry fully.',
  ('Empty the canister', 'With a parent, empty your vacuum canister or bag over the trash and check the filter.'), [
  V('filter', 'Empty + Clean the Filter', '6-8', 'checklist.svg', [
    P("First thing before touching the filter?", "Always unplug a vacuum before opening it up.", "Before cleaning the vacuum:",
      ["Unplug it", "Turn it on high", "Fill it with water"], "Unplug it", "No power means no surprises."),
    P("You rinsed a washable filter. When does it go back in?", "A damp filter grows mold and can damage the motor. Wait until it's completely dry.", "Put a rinsed filter back:",
      ["Only when completely dry", "Right away while wet", "Never"], "Only when completely dry", "Most need about a full day to dry."),
  ]),
], requires=['home.floors']))

write(S('home.dust-smart', 'Dust Smart', 'Baseboards and blinds without the sneezes', 2, ('duster', 'Microfiber duster'), 'Dust Ninja', 'Top to bottom, catch, don\'t spread.',
  ('Blind wipe', 'Wipe one set of blinds or one wall of baseboards in your room.'), [
  V('baseboards', 'Baseboards', '3-5', 'checklist.svg', [
    O("Dust first, then wipe.", "Vacuum loose dust, then wipe with a damp cloth so you don't make mud.", "Order the baseboard clean",
      ["Vacuum loose dust", "Wipe with a damp cloth", "Dry with a clean cloth"]),
    P("Why vacuum before the damp cloth?", "Wet dust turns into streaky mud.", "Vacuum first because:",
      ["Wet dust smears into mud", "It's louder", "Cloths are expensive"], "Wet dust smears into mud", "Dry first, damp second."),
  ]),
  V('blinds', 'Window Blinds', '6-8', 'checklist.svg', [
    P("How do you set the blinds before wiping?", "Close the slats flat so they make one smooth surface.", "Before wiping blinds:",
      ["Close the slats flat", "Open them all the way", "Pull them off the window"], "Close the slats flat", "Flat slats wipe fast."),
    O("Do both sides.", "Wipe top to bottom, flip the slats the other way, and wipe again.", "Order the blinds job",
      ["Close the slats one way", "Wipe top to bottom", "Flip the slats", "Wipe the other side"]),
  ]),
]))

write(S('home.ceiling-fan', 'Ceiling Fan Dusting', 'The pillowcase trick: zero dust shower', 3, ('pillowcase', 'Dust-catch pillowcase'), 'Fan Tamer', 'Off, stopped, pillowcase on.',
  ('Pillowcase trick', 'With a parent spotting you on a sturdy step stool, dust one ceiling fan with an old pillowcase.'), [
  V('pillowcase', 'The Pillowcase Trick', '6-8', 'checklist.svg', [
    P("Before dusting a ceiling fan, the fan must be...", "Switched off and completely stopped. Spinning blades can hit you.", "Dust a fan only when it's:",
      ["Off and fully stopped", "On low", "On high"], "Off and fully stopped", "Switch it off and wait for the blades to stop."),
    P("Why slide an old pillowcase over each blade?", "Pull it back along the blade and the dust falls inside the case instead of on you.", "The pillowcase:",
      ["Catches the dust inside", "Makes the fan spin faster", "Cools the room"], "Catches the dust inside", "No dust raining onto the bed or floor."),
  ]),
], together=True, safety=["Use a sturdy step stool with a parent spotting you."]))

write(S('home.windows', 'Streak-Free Windows', 'Crystal-clear glass, no streaks', 2, ('squeegee', 'Mini squeegee'), 'Clear View', 'Shade, microfiber, top down.',
  ('One window', 'Clean the inside of one window in your home using the top-down method.'), [
  V('interior', 'Inside Windows', '3-5', 'checklist.svg', [
    P("Best time to wash windows?", "Sun dries cleaner too fast and leaves streaks. Clean in the shade.", "Clean windows when:",
      ["They're in the shade", "The sun blasts on them", "They're frozen"], "They're in the shade", "Slow drying means fewer streaks."),
    O("Top to bottom, then dry.", "Spray, wipe top to bottom with microfiber, then buff dry.", "Order the window wipe",
      ["Spray the glass", "Wipe top to bottom", "Buff dry with a dry cloth"]),
  ]),
]))

write(S('home.bathroom', 'Bathroom Deep Clean', 'Tub, tile and glass doors that sparkle', 3, ('scrub-brush', 'Shower scrub brush'), 'Sparkle Master', 'Spray, wait, scrub, rinse.',
  ('Glass door', 'With a parent okay, clean one glass shower door or tub wall using the spray-wait-scrub method.'), [
  V('tub', 'Tub + Shower Walls', '6-8', 'checklist.svg', [
    P("Spray cleaner on the tub. Scrub right away?", "Let it sit a few minutes so it loosens the grime, then scrub less.", "After spraying, you should:",
      ["Wait a few minutes, then scrub", "Rinse it off instantly", "Leave it for a week"], "Wait a few minutes, then scrub", "Cleaner needs time to work."),
    P("Why turn on the fan or open a window?", "Cleaning sprays need fresh air.", "While cleaning a bathroom:",
      ["Turn on the fan or open a window", "Close every door tight", "Mix two cleaners"], "Turn on the fan or open a window", "Fresh air keeps fumes from building up."),
  ]),
  V('glass-doors', 'Glass Shower Doors', '6-8', 'checklist.svg', [
    P("White cloudy film on the glass is...", "Soap scum: soap and hard water stuck together.", "The cloudy film is:",
      ["Soap scum", "Frost", "Paint"], "Soap scum", "A vinegar-and-dish-soap spray dissolves it."),
    P("Best way to keep it from coming back?", "Squeegee the glass after each shower so water can't dry on it.", "Keep scum away by:",
      ["Squeegeeing after showers", "Never showering", "Using hotter water"], "Squeegeeing after showers", "Ten seconds a day saves a big scrub later."),
  ]),
], safety=[NEVER_MIX, "Keep the fan on or a window open."]))

write(S('home.slow-drain', 'Unclog a Slow Drain', 'Pull the hair, free the flow', 3, ('drain-tool', 'Drain hair tool'), 'Flow Fixer', 'Hair out, hot water through.',
  ('Drain check', 'With a parent, pull the stopper from a slow bathroom sink and check for trapped hair.'), [
  V('sink', 'Bathroom Sink', '6-8', 'sink.svg', [
    P("The bathroom sink drains slowly. Usual cause?", "Hair and soap build up just under the stopper.", "Most slow sinks are blocked by:",
      ["Hair and soap under the stopper", "A fish", "Too much clean water"], "Hair and soap under the stopper", "It's usually right at the top, easy to reach.", state='dry'),
    O("Clear it without harsh chemicals.", "Pull the stopper, grab the hair with a drain tool, then flush with hot tap water.", "Order the fix",
      ["Pull out the stopper", "Hook out hair with a drain tool", "Rinse the stopper", "Run hot tap water"], state='rinsed'),
  ]),
], safety=["Don't use chemical drain cleaners unless an adult does it."]))

write(S('home.tp-roll', 'Change the TP Roll', 'Be the hero who actually replaces it', 1, ('tp-roll', 'Fresh TP roll'), 'Roll Hero', 'Squeeze, slide, pop.',
  ('Replace it', 'Next time the toilet paper runs out, replace the roll on the holder yourself.'), [
  V('roll', 'Swap the Roll', '1-2', 'checklist.svg', [
    O("Squeeze, slide, pop.", "Squeeze the spring rod, slide the new roll on, and pop the rod back in the holder.", "Order the swap",
      ["Squeeze the spring rod out", "Slide the new roll on", "Pop the rod back in"]),
    P("The roll runs out. Who replaces it?", "Whoever uses the last square puts on a new roll. That's how a family stays happy.", "Last square used?",
      ["You put a new roll on", "Leave it for someone else", "Hide the empty tube"], "You put a new roll on", "Nobody likes finding an empty holder."),
  ]),
]))

write(S('home.disinfect', 'Germ Spots', 'Doorknobs, switches and remotes, cleaned right', 2, ('spray', 'Spray bottle'), 'Germ Buster', 'Clean first, then disinfect.',
  ('Touch-spot sweep', 'With a parent, wipe the doorknobs, light switches and remotes in your home.'), [
  V('high-touch', 'High-Touch Spots', '3-5', 'checklist.svg', [
    P("Which spots get touched the most?", "Doorknobs, light switches, faucet handles and remotes pick up germs fastest.", "High-touch spots include:",
      ["Doorknobs and light switches", "The ceiling", "The inside of a closet"], "Doorknobs and light switches", "Everyone touches them every day."),
    P("Disinfectant wipe: wipe and dry right away?", "The label says how long the surface must stay wet to kill germs. Leave it wet that long.", "After wiping, the spot should:",
      ["Stay wet as long as the label says", "Be dried right away", "Be wiped with water"], "Stay wet as long as the label says", "That wet time is what kills the germs."),
  ]),
], safety=["Wash your hands after using cleaning wipes."], sources=EPA("disinfecting: clean first, follow the label's wet time")))

write(S('home.trash', 'Trash Day Pro', 'No leaks, no drips, boxes flat', 1, ('trash-can', 'Lidded trash can'), 'Bin Boss', 'Tie, lift, reline.',
  ('Take it out', 'Take out the kitchen trash, put a new bag in, and flatten one cardboard box for recycling.'), [
  V('take-out', 'Take Out + Reline', '1-2', 'checklist.svg', [
    O("Out with the old, in with the new.", "Tie the bag, lift it out instead of dragging, then put in a new bag.", "Order the trash job",
      ["Tie the bag closed", "Lift it out, don't drag", "Carry it to the outside bin", "Put in a fresh bag"]),
    P("Why lift the bag instead of dragging it?", "Dragging rips the bottom and leaks garbage juice everywhere.", "Lift the bag because:",
      ["Dragging rips it and leaks", "It's heavier that way", "Bags like it"], "Dragging rips it and leaks", "One rip makes a big mess."),
  ]),
  V('boxes', 'Break Down Boxes', '3-5', 'checklist.svg', [
    P("Why flatten cardboard boxes?", "Flat boxes take up way less room in the recycling bin.", "Flatten boxes so they:",
      ["Fit in the recycling bin", "Look cooler", "Weigh more"], "Fit in the recycling bin", "Whole boxes fill a bin in seconds."),
    O("Flat in seconds.", "Pull off the tape, pop open the bottom flaps, and press the box flat.", "Order the flatten",
      ["Pull off the tape", "Open the bottom flaps", "Press the box flat", "Keep it dry for recycling"]),
  ]),
]))

# ============================================================ clothing
write(S('fixer.fix-rip', 'Fix a Rip', 'Small tears and fallen hems, fixed fast', 3, ('thread-spool', 'Thread spool'), 'Patch Up', 'Small stitches, matching thread.',
  ('Find a fix', 'Look through your clothes for one small rip or loose hem and show a parent how you would fix it.'), [
  V('whipstitch', 'Whipstitch a Small Rip', '6-8', 'button-sew.svg', [
    P("Which thread color?", "Thread that matches the fabric hides the repair.", "Pick thread that:",
      ["Matches the fabric", "Is the brightest color", "Is extra thick"], "Matches the fabric", "Matching thread makes the fix nearly invisible.", state='placed'),
    O("Small loops over the edge.", "Knot the thread, work from the inside, and loop small even stitches over the torn edges.", "Order the whipstitch",
      ["Knot the end of the thread", "Turn the item inside out", "Loop small stitches over the edges", "Knot off on the inside"], state='x-stitched'),
  ]),
  V('hem-tape', 'Hem With Fabric Tape', '6-8', 'ironing.svg', [
    O("No-sew hem in minutes.", "Fold the hem, slip the fusing tape inside, and press with an iron as the package says.", "Order the no-sew hem",
      ["Fold the hem to the right length", "Slip hem tape inside the fold", "Press with an iron per the package", "Let it cool before wearing"], state='wrinkled'),
    P("Where does the iron rest between presses?", "Stand it up on its heel so nothing gets scorched.", "Between presses, the iron:",
      ["Stands upright on its heel", "Lies flat on the fabric", "Goes on the carpet"], "Stands upright on its heel", "A flat hot iron burns fabric and boards.", state='body'),
  ]),
], hazards=['blade', 'heat'], safety=["Keep needles in a pincushion.", "Rest a hot iron on its heel."], requires=['fixer.sew-button']))

write(S('home.sneakers', 'Fresh White Sneakers', 'Clean kicks without the yellow stains', 2, ('sneaker-brush', 'Sneaker brush'), 'Clean Kicks', 'Gentle soap, no sun, no bleach.',
  ('Shoe spa', 'Clean one pair of sneakers: laces out, dry brush, gentle scrub, air dry.'), [
  V('whites', 'Clean White Sneakers', '3-5', 'shoe.svg', [
    O("Prep before you scrub.", "Laces out, then brush off dry dirt so you don't turn it into mud.", "Order the clean",
      ["Take out the laces", "Brush off dry dirt", "Scrub with mild soapy water", "Air dry with paper stuffed inside"], state='untied'),
    P("Where do they dry?", "Strong sun and bleach can turn white rubber yellow. Air dry indoors.", "Dry white sneakers:",
      ["Indoors, out of direct sun", "In bright sun on the porch", "In the oven"], "Indoors, out of direct sun", "Sun and heat yellow the soles.", state='tied'),
  ]),
]))

write(S('home.closet', 'Closet Reset', 'Find any outfit in 10 seconds', 2, ('hangers', 'Matching hangers'), 'Closet Captain', 'By type, by season.',
  ('Closet reset', 'Pull out three things that no longer fit and group the rest of your closet by type.'), [
  V('season-type', 'By Season + Type', '3-5', 'checklist.svg', [
    O("Sort it the smart way.", "Pull out what doesn't fit, group by type, then store off-season clothes up high.", "Order the closet reset",
      ["Pull out what doesn't fit", "Group by type: shirts, pants, jackets", "Put off-season clothes in a bin", "Hang everyday stuff at eye level"]),
    P("It's July in Florida. Where do heavy winter coats go?", "Off-season clothes go in a bin or up high, so everyday stuff is easy to reach.", "Winter coats in July go:",
      ["In a bin or on a high shelf", "Front and center", "On the floor"], "In a bin or on a high shelf", "Keep the clothes you wear now in easy reach."),
  ]),
]))

write(S('home.pack-suitcase', 'Pack a Carry-On', 'One bag, everything you need, no overweight fees', 3, ('carry-on', 'Carry-on suitcase'), 'Light Traveler', 'Roll it, plan it, 3-1-1.',
  ('Packing list', 'Make a packing list for a 3-day trip and lay out outfits before packing.'), [
  V('carry-on', 'Carry-On Packing', '6-8', 'checklist.svg', [
    P("Roll or fold T-shirts?", "Rolling saves space and cuts down on wrinkles.", "Best way to pack T-shirts:",
      ["Roll them tight", "Leave them flat and loose", "Wad them up"], "Roll them tight", "Rolled clothes fit in gaps."),
    P("Liquids in a carry-on: the 3-1-1 rule means...", "Containers 3.4 ounces or less, all in one quart-size bag, one bag per person.", "TSA's 3-1-1 rule:",
      ["3.4 oz bottles, 1 quart bag, 1 per person", "3 bags of any size", "1 big bottle of shampoo"], "3.4 oz bottles, 1 quart bag, 1 per person", "Put the bag on top so it's easy to pull out at security."),
    O("Heavy stuff at the wheels.", "Shoes and heavy items go at the bottom by the wheels so the bag stays balanced.", "Order the packing",
      ["Shoes and heavy items by the wheels", "Rolled clothes in the middle", "Liquids bag on top"]),
  ]),
], requires=['home.closet'], sources=TSA("3-1-1 liquids rule")))

# ============================================================ tools & home maintenance
write(S('fixer.hang-picture', 'Hang a Picture', 'Straight nails, level frames, solid anchors', 3, ('level', 'Bubble level'), 'Level Up', 'Mark, level, then nail.',
  ('Level check', 'With a parent, use a level or a level app to check if a frame at home hangs straight.'), [
  V('hammer', 'Hammer a Nail Straight', '6-8', 'toolbox.svg', [
    P("Trick to keep your fingers safe?", "Hold the nail with a clothespin or comb while you tap it started.", "Hold the nail with:",
      ["A clothespin or comb", "Your fingertips at full swing", "Your teeth"], "A clothespin or comb", "Your fingers stay out of the way.", state='open'),
    O("Tap, then swing.", "Light taps to start, then let go and use steady swings, eyes on the nail head.", "Order the hammering",
      ["Mark the spot", "Light taps to start the nail", "Move your hand away", "Steady swings to finish"], state='open'),
  ]),
  V('level-frame', 'Hang a Frame Level', '6-8', 'checklist.svg', [
    O("Measure twice, nail once.", "Measure, mark lightly, check with a level, then nail or hook.", "Order the frame hang",
      ["Measure where it goes", "Mark lightly in pencil", "Check level", "Nail in the hook"]),
    P("Frame center at about what height?", "About 57 inches from the floor puts art at most people's eye level.", "A good center height is about:",
      ["57 inches", "6 inches", "10 feet"], "57 inches", "Galleries use roughly eye level."),
  ]),
  V('anchor', 'Use a Drywall Anchor', '6-8', 'checklist.svg', [
    P("No stud behind the wall. What holds the screw?", "A drywall anchor spreads out inside the wall so the screw can't pull out.", "With no stud, use:",
      ["A drywall anchor", "Tape", "A longer nail"], "A drywall anchor", "Plain drywall crumbles around a lone screw."),
    O("Anchor first, then screw.", "Screw-in anchors twist into the wall with a screwdriver, then the screw goes into the anchor.", "Order the anchor job",
      ["Mark the spot", "Twist the anchor in flush", "Drive the screw into the anchor", "Hang the frame"]),
  ]),
], requires=['fixer.toolbox']))

write(S('fixer.cabinet-handle', 'Tighten a Handle', 'Wobbly handle? Two-minute fix', 2, ('screwdriver', 'Phillips screwdriver'), 'Snug Fix', 'Inside the door, snug not stripped.',
  ('Handle hunt', 'Find one loose cabinet or drawer handle at home and tighten it with a parent.'), [
  V('handle', 'Loose Cabinet Handle', '3-5', 'toolbox.svg', [
    P("Where's the screw for a cabinet handle?", "Open the door. The screw is on the inside, behind the handle.", "The handle screw is:",
      ["On the inside of the door", "Under the counter", "Inside the handle"], "On the inside of the door", "Hold the handle outside, turn the screw inside.", state='open'),
    P("How tight?", "Snug is enough. Cranking too hard strips the screw or cracks the wood.", "Tighten until:",
      ["Snug and not wobbly", "It won't turn at all, then more", "The door cracks"], "Snug and not wobbly", "Righty-tighty, but stop at snug.", state='phillips'),
  ]),
], requires=['fixer.toolbox']))

write(S('fixer.gfci', 'Reset a GFCI Outlet', 'The outlet with buttons: what to do when it trips', 2, ('gfci', 'GFCI outlet'), 'Outlet Smart', 'Dry hands, press Reset.',
  ('Find the GFCIs', 'With a parent, find the outlets with Test and Reset buttons in your kitchen and bathrooms.'), [
  V('reset', 'Press Reset', '6-8', 'checklist.svg', [
    P("Bathroom outlet died. It has TEST and RESET buttons. Now?", "Make sure your hands and the area are dry, then press RESET firmly.", "Dead GFCI outlet:",
      ["Dry hands, press RESET", "Stick a fork in it", "Pour water on it"], "Dry hands, press RESET", "GFCIs cut power fast to protect you near water."),
    P("It trips again right away. What now?", "Something on that circuit may be faulty. Unplug things and tell an adult.", "If it keeps tripping:",
      ["Unplug things and tell an adult", "Tape the button down", "Keep pressing it"], "Unplug things and tell an adult", "Repeated trips mean a problem to check."),
  ]),
], hazards=['electric'], safety=["Only touch outlets with dry hands."]))

write(S('fixer.hvac-filter', 'Change the AC Filter', 'Cleaner air and a happier AC in 2 minutes', 2, ('air-filter', 'Fresh AC filter'), 'Air Boss', 'Size on the edge, arrow to the unit.',
  ('Filter check', 'With a parent, find your AC filter, read its size off the edge, and check how dirty it is.'), [
  V('swap', 'Swap the Filter', '6-8', 'checklist.svg', [
    P("Where do you find the right filter size?", "It's printed on the edge of the old filter, like 20x25x1.", "The filter size is:",
      ["Printed on the old filter's edge", "Always the same in every home", "On the thermostat"], "Printed on the old filter's edge", "Take a photo of it before you shop."),
    P("Which way does the arrow on the filter point?", "The arrow points the way air flows: toward the AC unit or furnace, away from the room.", "The airflow arrow points:",
      ["Toward the AC unit", "Toward the room", "Up at the ceiling"], "Toward the AC unit", "Backward filters don't filter well."),
    P("How often in a Florida home?", "Many filters need changing every 1 to 3 months, more with pets or allergies.", "Check or change it about:",
      ["Every 1 to 3 months", "Once every 10 years", "Never"], "Every 1 to 3 months", "A clogged filter makes the AC work harder."),
  ]),
], safety=["Turn the system off at the thermostat first."], sources=ENERGY("filter changes every 1-3 months, airflow direction")))

write(S('fixer.squeaky-hinge', 'Silence a Squeaky Door', 'No more horror-movie creaks', 1, ('hinge', 'Quiet door hinge'), 'Hush Hinge', 'A little lube, swing, wipe.',
  ('Squeak hunt', 'Find the squeakiest door in your home and quiet it with a parent.'), [
  V('lube', 'Lubricate the Hinge', '3-5', 'checklist.svg', [
    P("What quiets a squeaky hinge?", "A little petroleum jelly or bar soap rubbed on the hinge pin stops the rub.", "Quiet a hinge with:",
      ["Petroleum jelly on the hinge pin", "Water", "Glue"], "Petroleum jelly on the hinge pin", "The squeak is metal rubbing on metal."),
    O("Lube, swing, wipe.", "Rub it on the pin, swing the door back and forth, then wipe off extra.", "Order the fix",
      ["Rub lubricant on the hinge pin", "Swing the door back and forth", "Wipe off the extra"]),
  ]),
]))

write(S('fixer.running-toilet', 'Fix a Running Toilet', 'Stop the endless hiss and save water', 3, ('flapper', 'New toilet flapper'), 'Leak Stopper', 'Chain slack, flapper seals.',
  ('Tank peek', 'With a parent, lift the toilet tank lid and find the flapper and the chain.'), [
  V('flapper', 'Check the Flapper', '6-8', 'checklist.svg', [
    P("The toilet keeps running after a flush. Usual cause?", "The rubber flapper at the bottom of the tank isn't sealing, so water leaks through.", "A running toilet is usually:",
      ["A flapper not sealing", "A broken seat", "Too much paper"], "A flapper not sealing", "Water sneaks past a worn or stuck flapper."),
    P("Chain too tight or too loose?", "It needs a little slack. Too tight holds the flapper open. Too loose gets stuck under it.", "The flapper chain should have:",
      ["A little slack", "No slack at all", "Knots in it"], "A little slack", "Adjust one link at a time."),
    O("Replacing the flapper.", "Turn off the valve behind the toilet, flush to drain the tank, swap the flapper, turn water on.", "Order the swap",
      ["Turn off the water valve behind it", "Flush to empty the tank", "Swap the flapper", "Turn the water back on and test"]),
  ]),
], requires=['fixer.unclog-toilet'], sources=EPA("leaky toilets waste water")))

write(S('fixer.doors-windows', 'Doors + Windows', 'Unstick windows and stop sneaky drafts', 3, ('weatherstrip', 'Weatherstrip roll'), 'Seal Master', 'Clean the track, test the seal.',
  ('Dollar test', 'With a parent, close an outside door on a dollar bill and see if it slides out easily.'), [
  V('stuck-window', 'Unstick a Window', '6-8', 'checklist.svg', [
    P("A window won't slide. Check what first?", "It might just be locked. Check the latch before anything else.", "First check:",
      ["The lock latch", "Hit it with a hammer", "Call the fire department"], "The lock latch", "Easy things first."),
    O("Clean and glide.", "Vacuum the track, wipe it, then rub a little candle wax or bar soap on it.", "Order the fix",
      ["Make sure it's unlocked", "Vacuum the track", "Wipe it clean", "Rub wax on the track"]),
  ]),
  V('weatherstrip', 'Check Weatherstripping', '6-8', 'checklist.svg', [
    P("The dollar-bill test: close the door on a bill. It slides right out. That means...", "The seal is weak and cool AC air is leaking out.", "The bill slides out easily:",
      ["The seal is weak", "The door is perfect", "The bill is fake"], "The seal is weak", "Good weatherstripping grips the bill."),
    P("Why does a weak seal matter in Florida?", "Leaks let hot, humid air in and cold air out, so the AC runs longer.", "A leaky door seal:",
      ["Makes the AC work harder", "Saves electricity", "Keeps bugs out"], "Makes the AC work harder", "Sealing leaks saves energy."),
  ]),
], sources=ENERGY("weatherstripping and air sealing")))

write(S('fixer.thermostat', 'Program the Thermostat', 'Comfy when home, saving when away', 2, ('thermostat', 'Smart thermostat'), 'Temp Tamer', 'Set it once, save all year.',
  ('Schedule look', 'With a parent, open your thermostat schedule and find the home, away and sleep temperatures.'), [
  V('schedule', 'Smart Schedule', '6-8', 'checklist.svg', [
    O("Four times a day matter.", "Most schedules have wake, away, home and sleep settings.", "Order a weekday schedule",
      ["Wake", "Away", "Home", "Sleep"], items=["Home", "Sleep", "Wake", "Away"]),
    P("Summer cooling: a common energy-saving setting when you're home?", "Energy.gov suggests around 78°F when you're home in summer, and warmer when you're away.", "Summer, home and awake, try about:",
      ["78°F", "60°F", "90°F"], "78°F", "Each degree warmer in summer saves energy."),
  ]),
], sources=ENERGY("thermostat settings (78°F home in summer)")))

write(S('fixer.cables', 'Tame the Cables', 'Clean desk, zero tangled cords', 1, ('velcro-ties', 'Velcro cable ties'), 'Cord Wrangler', 'Label, bundle, route.',
  ('Desk tidy', 'Bundle the cords behind your desk or TV with ties and label each plug.'), [
  V('tidy', 'Bundle + Label', '3-5', 'checklist.svg', [
    P("Best ties for cords you might move later?", "Velcro ties open and close as often as you like. Zip ties have to be cut.", "Reusable ties:",
      ["Velcro ties", "Zip ties", "Duct tape"], "Velcro ties", "Save zip ties for cords that never move."),
    P("Where should cords never run?", "Cords across walkways trip people and get damaged.", "Keep cords out of:",
      ["Walkways and under rugs", "Behind the desk", "Cable trays"], "Walkways and under rugs", "Cords under rugs can overheat."),
  ]),
]))

write(S('fixer.patch-paint', 'Patch + Paint', 'Fill holes, crisp edges, clean brushes', 3, ('paint-roller', 'Paint roller'), 'Wall Wizard', 'Fill, sand, tape, peel.',
  ('Hole hunt', 'With a parent, find one small nail hole in a wall and plan how you would patch it.'), [
  V('spackle', 'Patch a Nail Hole', '6-8', 'checklist.svg', [
    O("Fill, dry, sand, paint.", "Press spackle in with a putty knife, let it dry, sand it smooth, then touch up.", "Order the patch",
      ["Press spackle into the hole", "Scrape it flat", "Let it dry", "Sand smooth and touch up"]),
    P("Why overfill the hole a tiny bit?", "Spackle can shrink as it dries. A little extra gets sanded flat.", "Overfill slightly because:",
      ["It shrinks when it dries", "It looks fancy", "It dries faster"], "It shrinks when it dries", "Sand it even with the wall."),
  ]),
  V('painters-tape', 'Clean Edges With Tape', '6-8', 'checklist.svg', [
    P("Why press the tape edge down hard?", "A sealed edge stops paint from bleeding underneath.", "Press tape firmly so:",
      ["Paint can't seep under", "It's easier to see", "It sticks forever"], "Paint can't seep under", "Run a fingernail along the edge."),
    P("When do you pull the tape?", "Peel it while the paint is still a little wet, slowly at an angle.", "Peel tape:",
      ["While paint is slightly wet, at an angle", "A month later", "Before painting"], "While paint is slightly wet, at an angle", "Dry paint can peel off with the tape."),
  ]),
  V('clean-brush', 'Clean Brushes + Rollers', '6-8', 'sink.svg', [
    P("Water-based paint washes out with...", "Warm soapy water cleans water-based (latex) paint. Oil paint needs an adult and special solvent.", "Clean latex paint with:",
      ["Warm soapy water", "Gasoline", "Nothing, let it dry"], "Warm soapy water", "Clean right away before paint hardens.", state='soapy'),
    O("Rinse until it runs clear.", "Scrape extra paint, wash, rinse until clear, then dry bristles flat or hanging.", "Order the cleanup",
      ["Scrape extra paint back in the can", "Wash in warm soapy water", "Rinse until water runs clear", "Dry the brush flat"], state='rinsed'),
  ]),
], safety=["Open a window when painting."], requires=['fixer.hang-picture']))

write(S('fixer.flat-pack', 'Build Flat-Pack Furniture', 'Read the picture steps, no leftover screws', 3, ('allen-key', 'Allen key set'), 'Builder', 'Count parts, follow steps, anchor it.',
  ('Parts count', 'Next time something flat-pack comes home, lay out and count all the parts with a parent first.'), [
  V('assemble', 'Follow the Diagrams', '6-8', 'checklist.svg', [
    P("Box is open. What's first?", "Lay out every part and count them against the list before you start.", "Before building:",
      ["Count all the parts", "Throw away the instructions", "Start screwing random pieces"], "Count all the parts", "Finding a missing piece at step 9 hurts."),
    P("Tighten every screw all the way right away?", "Keep them a little loose until the frame is together, then tighten all at the end.", "Tighten screws:",
      ["Snug first, fully at the end", "As hard as possible right away", "Never"], "Snug first, fully at the end", "Loose screws let pieces line up."),
    P("A tall bookshelf is built. One more step?", "Tall furniture can tip onto kids. Anchor it to the wall with the tip-over kit.", "Tall furniture should be:",
      ["Anchored to the wall", "Climbed to test it", "Left free-standing"], "Anchored to the wall", "Tip-overs injure kids every year."),
  ]),
], requires=['fixer.toolbox'], safety=["Get a second person for big or heavy pieces."], sources=CPSC("anchor furniture to prevent tip-overs")))

# ============================================================ plants & yard
write(S('home.plants', 'Plant Parent', 'Keep houseplants alive (and thriving)', 1, ('plant', 'Thriving houseplant'), 'Green Thumb', 'Finger test before you water.',
  ('Finger test', 'Do the finger test on one houseplant at home and water it only if the soil is dry.'), [
  V('water', 'Water by Soil Dryness', '1-2', 'checklist.svg', [
    P("How do you know when a plant needs water?", "Poke a finger in the soil. If the top inch is dry, water it.", "Water when:",
      ["The top inch of soil is dry", "It's Monday", "The leaves are wet"], "The top inch of soil is dry", "Too much water kills more plants than too little."),
    P("Water pooled in the saucer under the pot. Then what?", "Dump it out so the roots don't sit in water and rot.", "Water in the saucer:",
      ["Empty it", "Leave it there", "Add more"], "Empty it", "Soggy roots rot."),
  ]),
  V('repot', 'Repot a Root-Bound Plant', '3-5', 'checklist.svg', [
    P("Roots poking out the bottom holes means...", "The plant has outgrown its pot and needs more room.", "Roots out of the bottom:",
      ["It needs a bigger pot", "It's perfectly happy", "It needs less light"], "It needs a bigger pot", "Crowded roots can't drink well."),
    O("Up one size, not five.", "Pick a pot 1 to 2 inches wider, loosen the roots, add fresh soil, and water.", "Order the repot",
      ["Pick a pot 1-2 inches wider", "Gently loosen the roots", "Plant in fresh potting mix", "Water well"]),
  ]),
]))

write(S('home.hose', 'Coil a Garden Hose', 'No kinks, no tangles, no tripping', 1, ('hose-reel', 'Hose reel'), 'Hose Hero', 'Drain it, loop it, hang it.',
  ('Coil it', 'Next time the hose is used, drain it and coil it neatly in big loops.'), [
  V('coil', 'Kink-Free Coil', '3-5', 'checklist.svg', [
    O("Off, drain, coil.", "Turn the spigot off, drain the water, then lay the hose in big even loops.", "Order the coil",
      ["Turn the spigot off", "Drain the water out", "Coil in big loops", "Hang it or reel it up"]),
    P("Why big loops instead of tight wraps?", "Tight wraps twist the hose and make kinks that crack it.", "Coil in big loops so:",
      ["It doesn't kink or crack", "It looks shorter", "It's heavier"], "It doesn't kink or crack", "A kink-free hose lasts years."),
  ]),
]))

write(S('home.mow', 'Mow the Lawn Safely', 'Clear the yard, shoes on, adult right there', 4, ('mower', 'Lawn mower'), 'Yard Pro', 'Clear it, shoes on, hands off.',
  ('Yard sweep', 'Before the next mow, walk the yard with a parent and pick up sticks, toys and rocks.'), [
  V('mow', 'Mowing Basics', '9-12', 'checklist.svg', [
    O("Before the engine starts.", "Clear the yard, put on closed shoes and eye protection, and make sure no kids or pets are near.", "Order the prep",
      ["Walk the yard and pick up sticks, toys and rocks", "Closed-toe shoes and eye protection", "No kids or pets nearby", "Start the mower with an adult there"]),
    P("Grass is jammed under the mower. What do you do?", "Never reach under a mower that's running. Shut it off and wait for the blade to stop completely.", "Clog under the deck:",
      ["Turn it off, wait for the blade to stop", "Reach in quickly", "Kick it while running"], "Turn it off, wait for the blade to stop", "Blades keep spinning after you let go."),
  ]),
], hazards=['blade'], together=True, safety=["Never mow without an adult right there.", "No passengers, ever."], requires=['home.hose'], sources=CPSC("lawn mower safety")))

write(S('home.yard-chemicals', 'Store Pool + Yard Chemicals', 'Locked up, labeled, never mixed', 4, ('lock-cabinet', 'Locked chemical shelf'), 'Safe Storage', 'Original bottle, locked, never mixed.',
  ('Storage check', 'With a parent, check where pool or lawn chemicals are kept and that they are high and locked.'), [
  V('storage', 'Safe Storage', '9-12', 'checklist.svg', [
    P("Where should pool and lawn chemicals live?", "In their original containers, up high or locked, away from heat and little kids.", "Store chemicals:",
      ["Original containers, high or locked", "In old drink bottles", "Under the kitchen sink, open"], "Original containers, high or locked", "Drink bottles get mistaken for drinks."),
    P("Can you mix two pool chemicals to make them stronger?", "Never. Some pool chemicals mixed together make toxic gas or start fires.", "Mixing pool chemicals:",
      ["Never, it can make toxic gas", "Makes them work better", "Is fine outdoors"], "Never, it can make toxic gas", "Adults add one chemical at a time, per the label."),
  ]),
], hazards=['chemical'], together=True, safety=["Only adults handle pool and lawn chemicals."], requires=['home.mow'], sources=CPSC("pool chemical safety")))

# kitchen item from this list
write(S('kitchen.cast-iron', 'Cast-Iron Care', 'Clean it right and it lasts 100 years', 3, ('cast-iron', 'Cast-iron skillet'), 'Iron Keeper', 'No soak, dry hot, thin oil.',
  ('Skillet care', 'With a parent, clean and dry a cast-iron pan after cooking.'), [
  V('wash', 'Wash + Dry a Skillet', '6-8', 'pan.svg', [
    P("Can cast iron go in the dishwasher or soak overnight?", "Soaking and dishwashers strip the seasoning and make it rust.", "Cast iron should:",
      ["Never soak or go in the dishwasher", "Soak overnight", "Go in the dishwasher daily"], "Never soak or go in the dishwasher", "Water left on cast iron causes rust.", state='cold'),
    O("Wash, dry, oil.", "Scrub with hot water and a brush, dry it on low heat, then rub in a thin coat of oil.", "Order the care",
      ["Scrub with hot water and a brush", "Dry completely on low heat", "Rub a thin coat of oil inside", "Let it cool before storing"], state='cold'),
  ]),
], hazards=['heat'], safety=["Use a pot holder: the handle gets hot too."], requires=['kitchen.scrambled-eggs']))
print('home & living written')
