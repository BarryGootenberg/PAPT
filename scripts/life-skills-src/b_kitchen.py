import sys; sys.path.insert(0, '/home/claude/gen')
from lsgen import *
USDA = lambda u: gov('USDA FoodSafety.gov', 'https://www.foodsafety.gov', u)
FDA = lambda u: gov('FDA - Nutrition Facts Label', 'https://www.fda.gov/food/nutrition-facts-label', u)
HEAT = "Ask before using the stove or oven."

# ---------------- stars on skills already live
add_stars('kitchen.crack-an-egg', [
  V('separate', 'Separate the Egg', '3-5', 'egg-bowl.svg', [
    Q("Yolk in one bowl, white in another.", "Crack the egg over a small bowl and let the white slip through your clean fingers while the yolk stays.", "Easiest way to separate:", "Let the white slip through clean fingers", ["Shake the egg hard", "Microwave it first"], "Your fingers act like a strainer.", st='cracked'),
    Q("A bit of yolk fell in the whites. Why care?", "Even a drop of yolk keeps egg whites from whipping up fluffy.", "Yolk in the whites:", "Stops them from whipping", ["Makes them whip faster", "Doesn't matter at all"], "Scoop it out with a piece of shell.", st='clean-bowl'),
  ]),
  V('peel-boiled', 'Peel a Hard-Boiled Egg', '3-5', 'egg-bowl.svg', [
    Q("Cooled boiled egg. Where do you crack it?", "Tap the wide end first. That's where the air pocket is, so peeling starts easy.", "Start cracking at:", "The wide end", ["The pointy middle", "Nowhere, bite it"], "The air pocket gives you a head start.", st='whole'),
    T("Roll, peel, rinse.", "Roll it on the counter to crack it all over, then peel under a little running water.", "Order the peel", ["Tap the wide end", "Roll it to crack all over", "Peel under running water", "Rinse off tiny bits"], st='cracked'),
  ]),
])
add_stars('kitchen.food-safety', [
  V('fridge-zones', 'Fridge Zones', '3-5', 'checklist.svg', [
    Q("Raw chicken goes on which shelf?", "Raw meat goes on the bottom shelf so its juices can't drip onto food you eat raw.", "Raw meat goes:", "Bottom shelf", ["Top shelf", "Door shelf"], "Drips fall down, so raw meat lives lowest."),
    Q("The fridge door is the warmest spot. What goes there?", "Condiments and drinks handle the door's swings in temperature. Milk and eggs stay inside.", "Best for the door:", "Ketchup and drinks", ["Milk and eggs", "Raw fish"], "Milk and eggs need the colder inside shelves."),
  ]),
  V('thaw-cool', 'Thaw + Leftovers', '6-8', 'checklist.svg', [
    Q("Frozen chicken for tomorrow's dinner. Thaw it how?", "Thaw it in the fridge overnight on a plate. The counter lets germs grow on the warm outside.", "Safest thaw:", "In the fridge overnight", ["On the counter all day", "In hot water for hours"], "The fridge keeps it cold the whole time."),
    Q("Dinner's done. When do leftovers go in the fridge?", "Within 2 hours. Spread big batches into shallow containers so they cool fast.", "Leftovers go in the fridge within:", "2 hours", ["8 hours", "The next morning"], "Germs grow fast at room temperature."),
  ]),
])
add_stars('kitchen.knife-basics', [
  V('onion-garlic', 'Dice an Onion, Mince Garlic', '6-8', 'cutting-board.svg', [
    T("Dice an onion: flat side down first.", "Halve it through the root, peel, lay it flat, then slice, then cut across.", "Order the dice", ["Cut in half through the root", "Peel and lay flat", "Slice toward the root, not through", "Cut across into dice"], st='veg-ready'),
    Q("Why leave the root end on?", "The root holds the layers together so the onion doesn't fall apart while you dice.", "Keep the root because:", "It holds the layers together", ["It tastes best", "It's poisonous"], "Toss the root when you're done.", st='claw-grip'),
    Q("Garlic: how do you get the peel off fast?", "Press the clove with the flat side of the knife. The peel cracks and slides off.", "Peel garlic by:", "Pressing it with the flat of the knife", ["Biting it", "Boiling it"], "Then rock the knife to mince it small.", st='sliced'),
  ]),
  V('knife-care', 'Knife Care: Wash, Hone, Sharpen', '9-12', 'cutting-board.svg', [
    Q("Done with the chef's knife. Dishwasher?", "Hand-wash, dry right away, and put it away. Never leave a knife in soapy water where someone can't see it.", "After using a chef's knife:", "Hand-wash, dry, put away", ["Toss it in the dishwasher", "Leave it in the sink"], "Hidden knives in sinks cut hands.", st='board-only'),
    Q("Honing vs sharpening?", "Honing straightens the edge often. Sharpening grinds a new edge a few times a year.", "A honing steel:", "Straightens the edge", ["Grinds a brand-new edge", "Cleans the knife"], "Hone often, sharpen rarely.", st='board-only'),
  ]),
])
add_stars('kitchen.measure', [
  V('scale-recipe', 'Halve or Double a Recipe', '6-8', 'measuring.svg', [
    Q("Recipe needs 3/4 cup. You're making half.", "Half of 3/4 is 3/8 cup, which is 6 tablespoons.", "Half of 3/4 cup is:", "6 tablespoons", ["1 cup", "2 tablespoons"], "3/4 cup = 12 tablespoons, half is 6.", st='setup'),
    Q("Doubling cookies: double the baking time too?", "Double the ingredients, not the time. Bake two trays and check at the original time.", "When you double a recipe:", "Double ingredients, keep the bake time", ["Double the time too", "Double the oven heat"], "Bigger batches go on more trays.", st='leveled'),
  ]),
])
add_stars('kitchen.scrambled-eggs', [
  V('over-easy', 'Fried Egg, Over-Easy', '6-8', 'pan.svg', [
    Q("Pan heat for a fried egg?", "Medium-low with a little butter. Too hot and the bottom burns before the white sets.", "Fry an egg on:", "Medium-low with butter", ["Highest heat", "A cold dry pan"], "Gentle heat keeps the yolk runny.", st='warm-butter'),
    T("Flip without breaking the yolk.", "Wait until the white is set, slide the spatula all the way under, flip gently, count to 20.", "Order the flip", ["Wait for the white to set", "Slide the spatula all the way under", "Flip low and gentle", "Cook 20 seconds, slide out"], st='flat-round'),
  ]),
])
add_stars('kitchen.meal-plan', [
  V('prep-lunches', 'Meal Prep 3 Lunches', '9-12', 'checklist.svg', [
    T("One cook, three lunches.", "Cook a grain and a protein, chop veggies, then split into three containers.", "Order the prep", ["Cook a big batch of grain", "Cook a protein", "Chop veggies", "Split into 3 containers and refrigerate"]),
    Q("How long do prepped lunches keep in the fridge?", "About 3 to 4 days. Freeze anything for later in the week.", "Prepped lunches keep about:", "3 to 4 days", ["3 weeks", "A whole month"], "Freeze extras past day 4."),
  ]),
])

# ---------------- new skills
K('kitchen.date-labels', 'Is It Still Good?', 'Best By, Use By and the sniff test, decoded', 2, 'Clean fridge shelf', 'Date Detective', 'Best By is quality. Use By is safety.',
  'Fridge check: With a parent, check dates on 5 things in the fridge and sort them: fine, use soon, toss.', [
  V('labels', 'Best By vs Use By', '3-5', 'checklist.svg', [
    Q("'Best By' on a cereal box means...", "Best By is about taste and crunch. It's usually still safe for a while after.", "Best By means:", "It tastes best before that date", ["It's poison after that date", "The store must throw it out"], "Quality, not safety."),
    Q("'Use By' on raw chicken means...", "Use By is the one to take seriously on fresh meat and dairy.", "Use By on meat means:", "Use or freeze it by then", ["Ignore it", "It tastes better after"], "Freeze it before the date if you won't cook it."),
  ]),
  V('gone-bad', 'Spot Food Gone Bad', '6-8', 'checklist.svg', [
    Q("Milk smells sour and looks lumpy.", "Sour smell or lumps mean milk has spoiled. Pour it out.", "Lumpy sour milk:", "Toss it", ["Stir it and drink", "Heat it up"], "Your nose is a good first test."),
    Q("Fuzzy mold on soft bread or berries.", "Mold on soft foods spreads deeper than you can see. Toss the whole thing.", "Mold on soft bread:", "Toss the whole loaf", ["Cut off the moldy part", "Toast it"], "Soft foods hide mold roots."),
    Q("Not sure about an egg?", "Put it in a bowl of water. Floating eggs are old. When in doubt, throw it out.", "An egg floats in water:", "It's old: toss it", ["It's extra fresh", "It's hard-boiled"], "Fresh eggs sink and lie flat."),
  ]),
], requires=['kitchen.food-safety'], sources=USDA("date labels, spoilage"))

K('kitchen.produce-care', 'Fresh Food Lasts Longer', 'Wash, store and freeze so nothing goes to waste', 2, 'Herb jar', 'Waste Warrior', 'Wash before eating, not before storing.',
  'Save something: Freeze a ripe banana or store fresh herbs the right way this week.', [
  V('wash', 'Wash Berries + Greens', '3-5', 'sink.svg', [
    Q("When do you wash berries?", "Right before eating. Washing early adds moisture that makes them mold faster.", "Wash berries:", "Right before eating", ["The day you buy them", "Never"], "Wet berries spoil quickly.", st='water'),
    T("Leafy greens hide sand.", "Swish leaves in a bowl of cold water, lift them out so dirt stays behind, then spin or pat dry.", "Order the wash", ["Fill a bowl with cold water", "Swish the leaves", "Lift them out, dirt stays", "Spin or pat dry"], st='rinsed'),
  ]),
  V('store-freeze', 'Store Herbs, Freeze Smart', '6-8', 'checklist.svg', [
    Q("Fresh parsley or cilantro: how do you keep it all week?", "Trim the stems and stand them in a jar of water in the fridge, like flowers.", "Store soft herbs:", "Stems in a jar of water", ["Loose in the freezer door", "On a sunny windowsill"], "Water keeps leaves crisp."),
    Q("Bananas getting spotty. Save them how?", "Peel and freeze them in a bag. Frozen bananas are great for smoothies and baking.", "Spotty bananas:", "Peel and freeze them", ["Freeze with the peel on", "Throw them out"], "Peeled first, or they're hard to peel later."),
    Q("Freezing bread or leftovers: what matters most?", "Squeeze out air and label with the date. Air causes freezer burn.", "Freeze food with:", "Air squeezed out and a date label", ["The lid off", "Lots of air in the bag"], "Labels stop mystery bags."),
  ]),
], sources=USDA("produce washing and storage"))

K('kitchen.nutrition-label', 'Read the Label', 'Serving size, sodium, hidden sugar, allergens', 2, 'Label magnifier', 'Label Reader', 'Check the serving size first.',
  'Label hunt: Pick two snacks at home and compare their serving size, sodium and added sugar.', [
  V('facts', 'Nutrition Facts Basics', '3-5', 'paper-form.svg', [
    Q("What do you check first on a Nutrition Facts label?", "Serving size. Every other number on the label is for one serving.", "Check first:", "Serving size", ["The color of the box", "Calories only"], "Eat two servings, double every number."),
    Q("5% Daily Value or less means...", "5% or less is low, 20% or more is high. Easy rule for sodium and sugar.", "5% DV or less is:", "Low", ["High", "Dangerous"], "5 is low, 20 is high."),
  ]),
  V('sugar-allergens', 'Hidden Sugar + Allergens', '6-8', 'paper-form.svg', [
    Q("Which of these is a sugar in disguise?", "Words ending in -ose, plus syrups, are sugars: dextrose, maltose, corn syrup.", "A hidden sugar:", "Dextrose", ["Salt", "Whole wheat flour"], "Ingredients are listed most to least."),
    Q("A friend has a peanut allergy. Where on the label do you look?", "Check the ingredient list and the 'Contains' line, which names major allergens like peanuts, milk and wheat.", "Look for allergens:", "Ingredients and the 'Contains' line", ["Calories", "The price"], "Also watch for 'may contain' warnings."),
  ]),
], sources=FDA("serving size, %DV, allergen labeling"))

K('kitchen.fire-safety', 'Kitchen Fire Safety', 'Grease fire? Lid on, never water', 2, 'Pan lid', 'Fire Smart', 'Lid on. Burner off. Never water.',
  'Lid check: With a parent, find which lid fits each pan and where the baking soda is kept.', [
  V('stove-habits', 'Safe Stove Habits', '3-5', 'pot.svg', [
    Q("Which way do pot handles point?", "Turn handles inward so nobody bumps them and spills something hot.", "Pot handles point:", "In, over the counter", ["Out past the edge", "At the door"], "Bumped handles cause bad burns.", st='boiling'),
    Q("Grab a hot pan with a damp oven mitt?", "A wet mitt turns heat into steam and burns right through. Mitts must be dry.", "Oven mitts must be:", "Dry", ["Wet", "Either is fine"], "Steam burns fast.", st='boiling'),
  ]),
  V('grease-fire', 'Grease Fire: What To Do', '6-8', 'pan.svg', [
    Q("Oil in the pan catches fire. Do you add water?", "Never. Water makes burning grease explode. Slide a lid on and turn off the burner.", "Small grease fire:", "Lid on, burner off", ["Throw water on it", "Carry the pan outside"], "No air, no fire.", st='cold'),
    T("Small fire, your moves.", "If it's small: lid on, burner off, baking soda if needed. If it grows, get out and call 911.", "Order the moves", ["Slide a lid on", "Turn off the burner", "Leave the lid on to cool", "If it grows: get out, call 911"], st='cold'),
  ]),
], hazards=['heat'], together=True, safety=["Never put water on a grease fire.", "If a fire grows, get out and call 911."], sources=gov('U.S. Fire Administration', 'https://www.usfa.fema.gov', 'cooking fire safety'))

K('kitchen.veg-prep', 'Chop Veggies', 'Carrots, tomatoes, peppers, potatoes, avocado', 3, 'Chef knife block', 'Prep Cook', 'Flat side down. Claw grip. Slow.',
  'Prep helper: With a parent, peel and chop one vegetable for dinner using the claw grip.', [
  V('carrot', 'Peel + Chop a Carrot', '6-8', 'cutting-board.svg', [
    Q("Which way do you push the peeler?", "Peel away from the hand holding the carrot, with the carrot on the board.", "Peel:", "Away from your hand", ["Toward your thumb", "Toward your face"], "Away from you means no slips into skin.", st='veg-ready'),
    Q("Round carrot keeps rolling. Fix?", "Cut a thin strip off one side so it sits flat. Flat side down, then chop.", "Stop the roll by:", "Cutting a flat side", ["Holding it in the air", "Chopping faster"], "Flat food doesn't roll under the blade.", st='claw-grip'),
  ]),
  V('tomato-pepper', 'Tomato + Bell Pepper', '6-8', 'cutting-board.svg', [
    Q("Knife keeps squishing the tomato. Why?", "A dull knife squishes. Use a sharp or serrated knife and saw gently.", "Slice tomatoes with:", "A sharp or serrated knife, gentle saw", ["A dull knife, pushing hard", "A spoon"], "Sawing beats pushing.", st='veg-ready'),
    T("Bell pepper: cut around the core.", "Stand it up, slice the four sides off the core, then cut strips.", "Order the cut", ["Stand the pepper up", "Slice off the 4 sides", "Toss the core and seeds", "Cut strips skin side down"], st='sliced'),
  ]),
  V('potato-avocado', 'Cube a Potato, Pit an Avocado', '6-8', 'cutting-board.svg', [
    Q("Why cut potato cubes the same size?", "Same size means they all cook at the same time.", "Even cubes because:", "They cook evenly", ["They look random", "They cook faster raw"], "Big and tiny pieces finish at different times.", st='claw-grip'),
    Q("How do you get the pit out of an avocado safely?", "Scoop it out with a spoon. Whacking the pit with a knife in your hand cuts lots of people.", "Remove an avocado pit with:", "A spoon", ["A knife chop toward your palm", "Your teeth"], "Avocado hand is a real ER injury.", st='sliced'),
  ]),
], hazards=['blade'], safety=["Keep fingers in the claw grip.", "Put a damp towel under the board so it can't slide."], requires=['kitchen.knife-basics'])

K('kitchen.tools', 'Kitchen Tool Tricks', 'Lemons, graters and shears like a pro', 2, 'Kitchen shears', 'Gadget Pro', 'Right tool, fingers clear.',
  'Tool time: Grate cheese or juice a lemon for a family meal with a parent nearby.', [
  V('lemon-grater', 'Lemon + Box Grater', '6-8', 'cutting-board.svg', [
    Q("Juice a lemon without seeds in the food?", "Squeeze it cut side up, or through your fingers or a strainer, to catch the seeds.", "Catch lemon seeds by:", "Squeezing through fingers or a strainer", ["Squeezing harder", "Eating them"], "Roll the lemon first for more juice.", st='veg-ready'),
    Q("Cheese is down to a small nub on the grater.", "Stop grating small ends. Knuckles are next. Save the nub for snacking.", "When the cheese gets small:", "Stop and save the end", ["Grate faster", "Hold it by the tips"], "Graters slice skin easily.", st='sliced'),
  ]),
  V('shears', 'Kitchen Shears', '6-8', 'checklist.svg', [
    Q("Best tool to snip herbs or open tough packaging?", "Kitchen shears cut herbs and plastic safely without a knife.", "Use:", "Kitchen shears", ["A big chef knife in the air", "Your teeth"], "Shears are steadier than a knife for this."),
    Q("Passing scissors to someone, which end goes to them?", "Hand them over handle first with the blades closed in your hand.", "Pass shears:", "Handle first, blades closed", ["Points first", "Tossed across"], "Closed blades, handle out."),
  ]),
], hazards=['blade'], safety=["Go slow near the end of the cheese."], requires=['kitchen.knife-basics'])

K('kitchen.rice', 'Fluffy Rice', 'No mush, no crunch, no burnt bottom', 3, 'Rice pot', 'Rice Master', 'Rinse, simmer, lid on, rest.',
  'Rice night: With a parent, cook a pot of white rice for dinner.', [
  V('white-rice', 'Stovetop White Rice', '6-8', 'pot.svg', [
    Q("Why rinse rice first?", "Rinsing washes off extra starch, so the rice cooks fluffy instead of gluey.", "Rinse rice to:", "Wash off starch so it's fluffy", ["Make it crunchy", "Add flavor"], "Rinse until the water runs mostly clear.", st='dry'),
    T("Simmer, don't peek.", "Common ratio: 1 cup long-grain rice to about 2 cups water. Follow the bag for your rice.", "Order the cook", ["Rinse the rice", "Bring rice and water to a boil", "Lid on, lowest heat, about 18 minutes", "Off the heat, rest 5, fluff"], st='boiling'),
  ]),
], hazards=['heat'], safety=[HEAT, "Lift lids away from your face."], requires=['kitchen.measure'])

K('kitchen.grilled-cheese', 'Grilled Cheese', 'Golden outside, melty inside', 2, 'Spatula', 'Melt Master', 'Medium-low. Patience wins.',
  'Lunch shift: Make a grilled cheese for someone at home, with a parent nearby.', [
  V('golden', 'Golden Grilled Cheese', '6-8', 'pan.svg', [
    Q("Where does the butter go?", "Butter the outside of the bread so it turns golden and crisp in the pan.", "Butter goes on:", "The outside of the bread", ["Inside with the cheese", "In a cup on the side"], "Outside = golden crust.", st='cold'),
    Q("Bread browning but the cheese isn't melting?", "The heat's too high. Medium-low and a lid help the cheese melt before the bread burns.", "Fix:", "Lower heat, add a lid", ["Turn heat to max", "Flip every 2 seconds"], "Low and slow melts the middle.", st='warm-butter'),
  ]),
], hazards=['heat'], safety=[HEAT], requires=['kitchen.sandwich'])

K('kitchen.saute', 'Stovetop Basics', 'Toast spices, sauté onions, steam broccoli', 3, 'Saute pan', 'Flavor Builder', 'Onions first, garlic last.',
  'Help with dinner: With a parent, sauté onions and garlic for a family meal.', [
  V('saute', 'Sauté Onions + Garlic', '6-8', 'pan.svg', [
    Q("Onions and garlic: which goes in first?", "Onions first, about 5 minutes. Garlic burns fast, so it goes in for the last minute.", "Add first:", "Onions", ["Garlic", "Both at once on high heat"], "Burnt garlic tastes bitter.", st='warm-butter'),
    Q("How do you know onions are ready?", "They turn soft and see-through and smell sweet.", "Onions are ready when:", "Soft and see-through", ["Black and crispy", "Still white and hard"], "Stir often on medium.", st='soft-curds'),
  ]),
  V('spices', 'Toast Spices', '6-8', 'pan.svg', [
    Q("Toasting whole spices in a dry pan. When are they done?", "When they smell strong and toasty, about a minute. Then off the heat right away.", "Spices are toasted when:", "They smell strong, about 1 minute", ["They smoke black", "After 10 minutes"], "They go from toasty to burnt fast.", st='cold'),
    Q("Should you walk away while spices toast?", "Stay and keep them moving. It only takes a minute to burn them.", "While toasting:", "Stay and shake the pan", ["Go check your phone", "Turn heat to high"], "Watch the pan the whole time.", st='warm-butter'),
  ]),
  V('steam', 'Steam Broccoli', '6-8', 'pot.svg', [
    Q("Crisp-tender broccoli steams for about...", "About 4 to 5 minutes over boiling water, until bright green and a fork just goes in.", "Steam broccoli about:", "4 to 5 minutes", ["30 minutes", "30 seconds"], "Bright green means done. Gray means overcooked.", st='boiling'),
    Q("Lifting the lid off a steamer. Which way?", "Tilt the lid away from you so the steam rolls away from your face.", "Open the lid:", "Tilted away from you", ["Toward your face", "Straight up fast"], "Steam burns.", st='cooked'),
  ]),
], hazards=['heat'], safety=[HEAT, "Lift lids away from your face."], requires=['kitchen.read-recipe'])

K('kitchen.potatoes-veg', 'Roast + Mash', 'Sheet-pan veggies and creamy mashed potatoes', 3, 'Sheet pan', 'Roast Boss', 'Spread out. Don\'t crowd.',
  'Side dish: With a parent, roast one tray of vegetables for dinner.', [
  V('sheet-pan', 'Sheet-Pan Veggies', '6-8', 'checklist.svg', [
    Q("Why spread veggies out on the pan?", "Crowded veggies steam and turn soggy. Space lets them brown and crisp.", "Spread veggies so they:", "Brown instead of steam", ["Cook slower", "Fall off"], "Use two pans if needed."),
    T("Toss, spread, roast, flip.", "Toss with oil and salt, spread out, roast at around 425°F, and flip halfway.", "Order the roast", ["Toss with oil and salt", "Spread in one layer", "Roast in a hot oven", "Flip halfway through"]),
  ]),
  V('mash', 'Boil + Mash Potatoes', '6-8', 'pot.svg', [
    Q("Start potatoes in cold water or boiling?", "Start cubed potatoes in cold salted water so they cook evenly all the way through.", "Start potatoes in:", "Cold salted water", ["Boiling oil", "No water"], "Cold start = even cooking.", st='dry'),
    Q("When are they ready to mash?", "When a fork slides in with no push. Drain well, then mash with butter and warm milk.", "Ready when:", "A fork slides in easily", ["They float", "They turn brown"], "Drain in a colander in the sink.", st='draining'),
  ]),
], hazards=['heat'], safety=[HEAT, "Use dry oven mitts."], requires=['kitchen.veg-prep'])

K('kitchen.meat-temp', 'Cook Meat Safely', 'Chicken at 165°F, beef browned and drained', 4, 'Meat thermometer', 'Temp Checker', '165°F. Check, don\'t guess.',
  'Thermometer check: With a parent, use a food thermometer to check cooked chicken at dinner.', [
  V('chicken', 'Pan-Seared Chicken Breast', '9-12', 'pan.svg', [
    Q("Chicken is safe to eat at what inside temperature?", "Poultry must reach 165°F in the thickest part, checked with a food thermometer.", "Chicken is safe at:", "165°F", ["100°F", "130°F"], "Color alone can fool you.", st='warm-butter'),
    Q("After touching raw chicken, then what?", "Wash your hands and anything the raw chicken touched before touching other food.", "After raw chicken:", "Wash hands and tools", ["Wipe hands on a towel", "Touch the salad"], "Raw poultry can spread germs.", st='cold'),
  ]),
  V('ground-beef', 'Brown + Drain Ground Beef', '9-12', 'pan.svg', [
    Q("Ground beef is done when...", "No pink left and it reaches 160°F.", "Ground beef is done at:", "160°F, no pink", ["Still red inside", "120°F"], "Break it up as it cooks.", st='soft-curds'),
    Q("Where does the hot grease go?", "Never down the sink: it clogs pipes. Pour it into a can, let it harden, then toss it.", "Drain grease into:", "A can, then the trash", ["The sink", "The toilet"], "Grease hardens in pipes.", st='cold'),
  ]),
], hazards=['heat'], safety=["Use a food thermometer.", "Wash hands after raw meat."], requires=['kitchen.food-safety'], sources=USDA("safe minimum temperatures 165°F / 160°F"))

K('kitchen.no-cook', 'No-Cook Kitchen', 'Dressing, guac and overnight oats', 1, 'Mason jar', 'No-Heat Hero', 'Zero stove, full flavor.',
  'No-cook chef: Make vinaigrette, guacamole or overnight oats for the family.', [
  V('vinaigrette', 'Shake a Vinaigrette', '3-5', 'checklist.svg', [
    Q("Classic dressing ratio?", "About 3 parts oil to 1 part vinegar or lemon, plus salt. Shake it in a jar.", "Vinaigrette ratio:", "3 oil to 1 vinegar", ["1 oil to 10 vinegar", "All salt"], "Taste and adjust."),
    Q("Oil and vinegar separated. Fix?", "Put the lid on and shake it again. A little mustard helps them stay mixed.", "Separated dressing:", "Shake again", ["Throw it out", "Add water"], "Separating is normal."),
  ]),
  V('guac', 'Homemade Guacamole', '3-5', 'checklist.svg', [
    T("Mash, squeeze, season.", "Scoop ripe avocado, mash with a fork, add lime juice and salt, stir in extras.", "Order the guac", ["Scoop out ripe avocado", "Mash with a fork", "Add lime juice and salt", "Stir in extras and taste"]),
    Q("Why the lime juice?", "Lime adds flavor and slows the guac from turning brown.", "Lime juice:", "Adds flavor and slows browning", ["Makes it spicy", "Thickens it"], "Press plastic wrap on top to store."),
  ]),
  V('oats', 'Overnight Oats', '3-5', 'checklist.svg', [
    T("Jar tonight, breakfast tomorrow.", "Oats and milk in equal parts, plus toppings, sealed in the fridge overnight.", "Order the oats", ["Add rolled oats to a jar", "Pour in equal milk", "Add fruit or toppings", "Seal and refrigerate overnight"]),
    Q("Why overnight in the fridge?", "The oats soak up the milk and turn soft, no cooking needed.", "The fridge time:", "Softens the oats", ["Cooks them hot", "Makes them crunchy"], "Eat within a couple of days."),
  ]),
])

K('kitchen.bake', 'Bake It Right', 'Pancakes, cookies and a perfect cake test', 3, 'Mixing bowl', 'Bake Boss', 'Follow the recipe exactly.',
  'Bake day: With a parent, bake one recipe start to finish and clean as you go.', [
  V('pancakes', 'Pancakes From Scratch', '6-8', 'pan.svg', [
    Q("Mix pancake batter until it's...", "Just combined, with small lumps. Overmixing makes pancakes tough.", "Stir batter until:", "Just combined, a few lumps", ["Totally smooth, 5 minutes", "Foamy"], "Lumps are fine.", st='liquid-eggs'),
    Q("When do you flip a pancake?", "When bubbles pop on top and the edges look dry.", "Flip when:", "Bubbles pop and edges look dry", ["Right away", "When it smokes"], "One flip only.", st='flat-round'),
  ]),
  V('cookies', 'Cookies + Greased Pan', '6-8', 'checklist.svg', [
    Q("Baking is different from cooking because...", "Baking is chemistry. Measure exactly and follow the recipe order.", "In baking you should:", "Measure exactly", ["Guess amounts", "Skip the leavening"], "Small changes change everything."),
    T("Grease and flour a cake pan.", "Rub butter on every surface, add flour, tilt to coat, tap out extra.", "Order the pan prep", ["Rub butter on bottom and sides", "Add a spoon of flour", "Tilt and tap to coat", "Tap out the extra"]),
  ]),
  V('toothpick', 'Toothpick Test', '6-8', 'checklist.svg', [
    Q("Toothpick in the center of the cake comes out wet.", "Wet batter means it needs more time. Clean or a few crumbs means it's done.", "Wet toothpick means:", "Bake longer", ["It's done", "It's burnt"], "Check again in a few minutes."),
    Q("Taking the pan out. What's on your hands?", "Dry oven mitts, and pull the rack out instead of reaching in.", "Use:", "Dry oven mitts", ["A wet towel", "Bare hands quickly"], "Ovens burn arms too."),
  ]),
], hazards=['heat'], safety=[HEAT, "Use dry oven mitts."], requires=['kitchen.measure'])

K('kitchen.reheat-gadgets', 'Reheat + Gadgets', 'Crispy pizza, air fryer, slow cooker', 3, 'Air fryer', 'Gadget Chef', 'Don\'t crowd the basket.',
  'Leftover glow-up: Reheat leftover pizza in a skillet or air fryer with a parent nearby.', [
  V('pizza', 'Crispy Leftover Pizza', '6-8', 'pan.svg', [
    Q("Microwave pizza goes soggy. Better way?", "A skillet on medium crisps the bottom. A lid for a minute melts the cheese.", "Crispy reheat:", "Skillet, then a lid", ["Microwave longer", "Wrap it in a wet towel"], "Or an air fryer for a few minutes.", st='cold'),
    Q("Air fryer basket: how full?", "One layer with space. Crowding blocks the hot air and makes food soggy.", "Fill the basket:", "One layer, with space", ["Packed to the top", "Stacked three deep"], "Shake halfway.", st='warm-butter'),
  ]),
  V('slow-cooker', 'Slow Cooker Safety', '9-12', 'checklist.svg', [
    Q("Frozen chunks of meat straight into a slow cooker?", "Thaw meat first. Frozen meat stays in the germ-growing temperature range too long.", "Slow cooker meat should be:", "Thawed first", ["Frozen solid", "Raw and left on the counter first"], "Thaw it in the fridge."),
    Q("Where does the slow cooker sit?", "On a clear, flat counter away from the edge, cords and anything that can burn.", "Place it:", "Flat counter, away from the edge", ["On the stove burner", "On the carpet"], "It stays hot for hours."),
  ]),
], hazards=['heat'], safety=[HEAT], requires=['kitchen.food-safety'])

K('kitchen.one-pot', 'One-Pot Meals', 'Chicken soup and a quick stir-fry', 4, 'Soup pot', 'Head Chef', 'Prep everything before the heat.',
  'Family dinner: With a parent, cook soup or a stir-fry for the whole family.', [
  V('soup', 'Chicken Soup From Scratch', '9-12', 'pot.svg', [
    T("Build the soup.", "Soften veggies, add broth and chicken, simmer until the chicken hits 165°F, season.", "Order the soup", ["Soften onion, carrot and celery", "Add broth and chicken", "Simmer until chicken reaches 165°F", "Shred chicken, season, serve"], st='dry'),
    Q("Simmer means...", "Small gentle bubbles, not a rolling boil. Boiling makes chicken tough.", "A simmer is:", "Small gentle bubbles", ["A wild rolling boil", "No heat"], "Turn it down once it boils.", st='boiling'),
  ]),
  V('stir-fry', 'Simple Stir-Fry', '9-12', 'pan.svg', [
    Q("Why prep everything before turning on the heat?", "Stir-fry cooks in minutes. There's no time to chop once the pan is hot.", "Before heating the pan:", "Chop and mix everything", ["Start the heat and chop slowly", "Skip the sauce"], "Chefs call it mise en place.", st='cold'),
    T("Hot pan, fast moves.", "Protein first, then hard veggies, then soft veggies, sauce at the end.", "Order the stir-fry", ["Cook the protein, set aside", "Hard veggies like carrots", "Soft veggies like peppers", "Protein back in with sauce"], st='warm-butter'),
  ]),
], hazards=['heat'], safety=["Turn handles in.", "Use a thermometer for chicken."], requires=['kitchen.meat-temp'])

K('kitchen.snacks', 'Smart Snacks + Smoothies', 'Snacks that keep you full, not crashed', 1, 'Snack board', 'Fuel Up', 'Protein, fiber, healthy fat.',
  'Snack plate: Build a snack plate for yourself with a protein, a fiber food and a healthy fat.', [
  V('snack-plate', 'Balanced Snack Plate', '3-5', 'plate.svg', [
    Q("Which snack plate keeps you full longest?", "Mix protein, fiber and a healthy fat, like cheese, apple slices and nuts.", "The filling plate:", "Cheese, apple and nuts", ["Just candy", "Only chips"], "Protein and fiber digest slowly.", st='empty'),
    H("Fill the plate.", "Protein, fiber and fat each take a section of the plate.", '#hot-plate', "Tap the plate to build it", state='set', done=['balanced']),
  ]),
  V('smoothie', 'Smoothie, Less Sugar', '3-5', 'checklist.svg', [
    Q("Which makes a smoothie sweet without added sugar?", "A frozen banana or berries add natural sweetness and thickness.", "Sweeten with:", "Frozen banana or berries", ["Five spoons of sugar", "Soda"], "Fruit does the job."),
    Q("Add what for staying power?", "Yogurt, milk or nut butter add protein so you're not hungry in an hour.", "Add protein with:", "Yogurt or nut butter", ["More juice", "Ice only"], "Protein keeps you full."),
  ]),
])

K('kitchen.drinks', 'Coffee + Tea', 'Brew a clean pot and the right cup of tea', 3, 'Tea kettle', 'Brew Crew', 'Right water, right time.',
  'Brew for the house: With a parent, brew tea or coffee for an adult at home.', [
  V('tea', 'Steep Tea Right', '9-12', 'pot.svg', [
    Q("Green tea tastes bitter. Likely why?", "Water too hot or steeped too long. Green tea likes water just below boiling for 2 to 3 minutes.", "Bitter green tea:", "Water too hot or too long", ["Not enough sugar", "The cup is too big"], "Black tea takes hotter water, 3 to 5 minutes.", st='boiling'),
    Q("Pouring boiling water from a kettle?", "Pour slowly, cup on the counter, never while holding the cup in your hand.", "Pour with:", "The cup on the counter", ["The cup in your hand", "Your eyes closed"], "Spills burn.", st='boiling'),
  ]),
  V('coffee', 'Brew Drip Coffee', '9-12', 'checklist.svg', [
    T("Clean pot, good coffee.", "Fresh water, filter, measured grounds, brew, then rinse the pot and toss the grounds.", "Order the brew", ["Fill with fresh cold water", "Add a filter", "Add measured grounds", "Brew, then clean up"]),
    Q("A common starting amount?", "About 1 to 2 tablespoons of grounds per 6 ounces of water. Adjust to taste.", "Start with:", "1-2 tbsp per 6 oz water", ["A whole bag per cup", "1 pinch per pot"], "Measure, don't guess."),
  ]),
], hazards=['heat'], safety=["Pour hot water slowly, cup on the counter."])

K('kitchen.lunch-pack', 'Pack a Lunch', 'Cold stays cold, lunch stays good', 1, 'Lunch box', 'Lunch Legend', 'Ice pack in, door closed.',
  'Lunch duty: Pack your own school lunch with an ice pack tomorrow.', [
  V('cold-lunch', 'Lunch That Stays Cold', '3-5', 'checklist.svg', [
    Q("Yogurt and a turkey sandwich in your lunch. What keeps it safe?", "An insulated bag plus an ice pack keeps cold food cold until lunch.", "Keep it cold with:", "Insulated bag + ice pack", ["A paper bag in the sun", "Nothing"], "Cold food needs to stay cold."),
    T("Pack smart.", "Main, fruit or veg, drink, ice pack, all in the insulated bag.", "Order the pack", ["A main like a sandwich", "A fruit or veggie", "A drink", "An ice pack on top"]),
  ]),
])

K('kitchen.recipe-math', 'Recipe Hacks', 'Swaps and seasoning that save dinner', 3, 'Spice rack', 'Recipe Hacker', 'Salt and acid fix bland.',
  'Taste test: Help season a family meal by tasting and adding salt or lemon a little at a time.', [
  V('swaps', 'Baking Swaps', '6-8', 'measuring.svg', [
    Q("Out of buttermilk?", "Stir 1 tablespoon of lemon juice or vinegar into 1 cup of milk and wait 5 minutes.", "Buttermilk swap:", "Milk + 1 tbsp lemon juice", ["Water + sugar", "Orange juice"], "The acid thickens the milk.", st='liquid-pour'),
    Q("Out of eggs for muffins?", "Mashed banana or applesauce can stand in for an egg in many muffins and pancakes.", "One egg swap:", "1/4 cup mashed banana", ["A cup of flour", "Nothing at all"], "Works best in sweet bakes.", st='setup'),
  ]),
  V('season', 'Salt + Acid', '6-8', 'checklist.svg', [
    Q("Soup tastes flat. First fix?", "Add a pinch of salt or a squeeze of lemon, then taste again.", "Flat food needs:", "A pinch of salt or squeeze of lemon", ["A cup of sugar", "More water"], "Season a little at a time."),
    Q("When do you taste while cooking?", "Taste as you go and right before serving.", "Taste:", "As you go", ["Never", "Only after serving"], "Use a clean spoon each time."),
  ]),
], requires=['kitchen.measure'])

K('kitchen.clean-as-you-go', 'Clean as You Cook', 'Finish cooking with a clean kitchen', 2, 'Dish rack', 'Clean Chef', 'Wipe, rinse, repeat.',
  'Clean cook: Next time you help cook, wash tools while things simmer so the sink is empty at the end.', [
  V('as-you-go', 'Clean as You Go', '3-5', 'sink.svg', [
    Q("Waiting for water to boil. Best use of the time?", "Wash the bowls and tools you're done with.", "While waiting:", "Wash used tools", ["Scroll your phone", "Pile more dishes"], "Small cleanups beat a giant mess.", st='soapy'),
    Q("Cutting board just held raw meat.", "Wash it with hot soapy water before it touches anything else. Use a different board for veggies.", "Raw-meat board:", "Hot soapy wash right away", ["Wipe with a dry towel", "Chop salad on it"], "Raw meat germs spread easily.", st='scrubbed'),
  ]),
], sources=USDA("cutting board cleaning"))
print('kitchen written')
