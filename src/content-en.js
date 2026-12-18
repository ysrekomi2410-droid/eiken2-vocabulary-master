'use strict';
// =============================================================
//  English（えいご）の やく — src/content.js と 同じ じゅんばんで 書きます。
//  画面では {日本語|にほんご} の 下に 小さく 出ます（「EN」ボタンで けせます）。
//  じゅんばんや 数が ずれると テスト（npm test）で わかります。
// =============================================================

const SQUARES = {
  start: { text: 'Start!' },
  goal: { text: 'Goal! Congratulations!' },
  quiz: { text: 'Quiz square!', sub: 'Get the next quiz right and move 2 (usually 1)' },
  blank: { text: 'Nothing happens.', sub: 'Take a breath and relax.' },
  tipCalendar: { text: 'Get a garbage calendar and put it on your fridge', sub: 'You can get one at city hall or on the city website' },
  tipHelp: { text: 'If you need help, ask: "Sumimasen, oshiete kudasai"', sub: 'Japanese people are usually happy to help' },
  tipConbini: { text: 'You can pay electricity and water bills at a convenience store', sub: 'Just bring the bill to the register' },
  tipWindow: { text: 'City halls and international centers often have help desks in other languages', sub: 'You can ask about visas, work, and hospitals' },
  tipSafety: { text: 'The "Safety tips" app gives disaster information', sub: 'Available in English, Chinese, and many other languages' },
  goodGreet: { text: 'You greeted a neighbor, and they told you the garbage days!', sub: 'Move 2' },
  goodIC: { text: 'You got an IC card! Trains and buses are easy now', sub: 'Move 1' },
  goodCity: { text: 'You registered your address at city hall!', sub: 'Move 1' },
  goodFriend: { text: 'You asked a Japanese friend about a rule you didn\'t know!', sub: 'Move 1' },
  badCrow: { text: 'You put out garbage the night before, and crows made a mess…', sub: 'Go back 1' },
  badBike: { text: 'You parked your bike on the street by the station, and it was taken away…', sub: 'Skip your next dice roll' },
  badNoise: { text: 'You were loud in your room late at night and got a complaint…', sub: 'Go back 1' },
  badBus: { text: 'You didn\'t press the stop button, and the bus passed your stop…', sub: 'Go back 1' },
  allOnigiri: { text: 'Everyone made onigiri (rice balls) together!', sub: 'Everyone moves 1' },
  talkGarbage: { text: 'How do you throw away garbage in your country? Same as Japan? Different?', sub: 'Tell everyone!' },
  talkTrain: { text: 'What surprised you on Japanese trains or buses?', sub: 'Tell everyone!' },
};

const CATEGORIES = {
  gomi: 'Garbage', train: 'Trains & buses', road: 'Roads & bikes', home: 'Neighbors & apartments',
  public: 'Public places', shop: 'Shopping', safety: 'Emergencies',
};

// [question, [choices…], explain, why]
const QUIZZES = [
  ['In many areas, what kind of garbage is kitchen waste (like vegetable peels)?', ['Burnable', 'Recyclable', 'Oversized'],
    'In many areas it is "burnable". Drain the water well first.', 'Japan burns a lot of its garbage. Less water means it burns better and smells less.'],
  ['When do you put out garbage?', ['On the set day, in the morning', 'The night before', 'Any time'],
    'Put it out on your area\'s set day, in the morning (usually by 8 a.m.).', 'At night, crows and cats make a mess. Pickup days are fixed, so garbage left on other days just stays there.'],
  ['How do you put out PET bottles?', ['Remove the cap and label, rinse lightly', 'Put them out as they are', 'Fill them with water'],
    'Take off the cap and label (often they go with plastics). Rinse and crush the bottle.', 'The bottle and cap are different materials. Separated, they can be recycled into new bottles or clothes.'],
  ['You want to throw away a sofa or bed. What do you do?', ['Apply to the city (oversized garbage)', 'Leave it at the garbage spot', 'Leave it in a park at night'],
    'Apply by phone or online for "oversized garbage" (sodai gomi). There is often a fee (a sticker).', 'Normal garbage trucks can\'t carry it. Leaving it anywhere is illegal dumping, and you may be fined.'],
  ['Your garbage bag was left with a "cannot collect" sticker. What do you do?', ['Take it back, sort it again, put it out next time', 'Leave it there', 'Put it in front of the next house'],
    'The sticker means the sorting or day was wrong. Take it back and put it out again correctly.', 'Otherwise, other residents have to clean it up. Following the rules keeps good relations with neighbors.'],
  ['What do you do with your phone on a train?', ['Silent mode, no phone calls', 'Talk loudly on the phone', 'Watch videos with sound'],
    'On Japanese trains, people don\'t talk on the phone. Messages are OK.', 'Trains are crowded and many people want quiet. In Japan, not bothering others is very important.'],
  ['Priority seats on the train. Which is correct?', ['Give your seat to elderly or disabled people', 'A place for luggage', 'Only for young people'],
    'You can sit if it\'s empty, but give it up when someone needs it.', 'Standing is hard for elderly, pregnant, or injured people. Look for the signs.'],
  ['How do you get on a train at the station?', ['Line up, let people get off first', 'Get on as soon as the door opens', 'Wait in the middle of the door'],
    'Line up along the marks on the platform and get on after people get off.', 'Getting off first lets everyone move quickly and safely without bumping.'],
  ['You want to get off at the next bus stop. What do you do?', ['Press the "stop" button', 'Nothing', 'Shout to the driver'],
    'When you hear the next stop announced, press the button.', 'If nobody gets off or waits, the bus may not stop.'],
  ['At the ticket gate, your IC card doesn\'t have enough money. What do you do?', ['Charge it at the fare machine', 'Jump over the gate', 'Follow someone through'],
    'Charge it at the fare adjustment machine near the gate. Ask station staff if you\'re not sure.', 'Fares depend on distance. Riding without paying can mean a big penalty.'],
  ['Where do bicycles usually ride?', ['Left side of the road', 'Right side of the road', 'Middle of the sidewalk'],
    'In Japan, bikes count as vehicles. Ride on the left side of the road (slowly on "bikes OK" sidewalks).', 'This protects walkers, especially children and the elderly. Cars also drive on the left in Japan.'],
  ['Riding a bike on a rainy day. Which is correct?', ['Wear a raincoat', 'Hold an umbrella', 'Look at your phone'],
    'Riding with an umbrella or phone in your hand is banned. You may be fined.', 'One-hand riding makes braking slow and very dangerous. Since April 2026, "blue tickets" (fines) have started.'],
  ['Where do you park your bike?', ['Bicycle parking', 'Street by the station', 'In front of a shop entrance'],
    'Use bicycle parking (sometimes there\'s a fee).', 'Bikes on the street block walkers and wheelchairs. If removed, you pay to get yours back.'],
  ['You bought a bike. What must you do?', ['Register it (bōhan tōroku)', 'Send a photo to city hall', 'Nothing'],
    'You can register it at the bike shop (a few hundred yen). It is required by law.', 'If stolen, the owner can be found. It also helps when police ask whose bike it is.'],
  ['The walk signal is red, but no cars are coming. What do you do?', ['Wait for green', 'Run across', 'Cross if no cars'],
    'Wait for green even with no cars.', 'Cars can come from places you can\'t see. Adults also set an example for children.'],
  ['In an apartment, what should you be careful about late at night (after 10 p.m.)?', ['Don\'t make loud noise', 'Use the washing machine or vacuum', 'Have a party with friends'],
    'Keep TV and music quiet at night. Use the washer and vacuum in the daytime.', 'Japanese apartment walls and floors are thin, so sound travels to the neighbors.'],
  ['You just moved into an apartment. You meet a neighbor. What do you say?', ['"Nice to meet you. I\'m ○○ in room △△."', 'Nothing', 'Look away'],
    'A simple greeting is fine. Tell them your name and room.', 'Neighbors who know you can help each other in disasters. They can also tell you the garbage rules.'],
  ['Can you leave your bike or things in the shared hallway?', ['No', 'OK in front of my room', 'OK only at night'],
    'Don\'t leave things in hallways, stairs, or in front of balcony emergency exits.', 'These are escape routes in a fire or earthquake.'],
  ['You moved. When must you register your new address at city hall?', ['Within 14 days', 'Within 1 year', 'Not needed'],
    'Register within 14 days of moving in, with your residence card.', 'Once registered, you can use health insurance, schools, and other services. Late registration may mean a fine.'],
  ['What do you do before getting into an onsen or sento (public bath)?', ['Wash your body', 'Put your towel in the water', 'Wear a swimsuit'],
    'Wash your body first. Don\'t put towels in the water. No swimsuits.', 'Many people share the same water, so it must stay clean.'],
  ['What must you bring to a hospital?', ['Health insurance card (e.g. My Number card)', 'Only a passport', 'Nothing'],
    'Show proof of health insurance (My Number insurance card or certificate).', 'With insurance, you usually pay only 30% of the cost.'],
  ['At the supermarket: "Do you need a bag?" What about bags?', ['They cost money (about 3–5 yen)', 'Always free', 'Not allowed'],
    'Plastic bags cost money. Bring your own eco bag.', 'This reduces plastic waste and protects the sea and nature (since 2020).'],
  ['You ate at a restaurant. What about tips?', ['No tip', '10%', '20%'],
    'Japan has no tipping. Saying "Gochisōsama deshita" (thank you for the meal) makes staff happy.', 'Service is included in the price. Some staff may be confused by a tip.'],
  ['A price tag says "税込 (zeikomi)". What does it mean?', ['Tax included', 'No tax', 'Sale price'],
    '"Zeikomi" means consumption tax is included (usually 10%, food 8%). This is what you pay.', 'If you only look at the "zeinuki" (tax-free) price, it will seem expensive at the register.'],
  ['What number do you call for sudden injury, illness, or fire?', ['119', '110', '117'],
    '119 is ambulance and fire. 110 is police (accidents, theft). Calls are free.', 'Numbers differ by country. Knowing Japan\'s numbers helps you get help fast.'],
  ['A big earthquake while you\'re in your room! What do you do first?', ['Get under a table and protect your head', 'Run outside right away', 'Take the elevator'],
    'Protect your head while it shakes. After it stops, turn off fire and open the door.', 'Moving during shaking can hurt you with falling things or broken glass. Elevators can stop and trap you.'],
];

// [statement, explain, why]
const OX_QUIZZES = [
  ['It\'s OK to smoke while walking on the street.', 'Many cities ban smoking on the street. Use smoking areas.', 'A cigarette is at a child\'s face height. It also reduces smoke and littered butts.'],
  ['At a convenience store: "Shall I heat it up?" Heating is free.', 'Heating your bento is a free service. "Hai, onegai shimasu" is fine.', 'Japanese convenience stores offer many services for people living alone.'],
  ['You can throw home garbage into convenience store trash cans.', 'Those bins are for things bought at the store. Home garbage goes to your local garbage spot.', 'Stores pay to process their own garbage.'],
  ['You can eat a bento on the shinkansen.', 'OK on the shinkansen and limited express trains. Many people avoid it on regular, crowded trains.', 'Manners differ between long-distance trains and short, crowded ones.'],
  ['Two adults can ride one bicycle together.', 'Two adults on one bike is banned (a small child in a special seat is OK).', 'Balance is bad and brakes don\'t work well — very dangerous.'],
  ['In Japan, you can\'t drink alcohol until age 20.', 'In Japan, alcohol and smoking start at 20. Shops may ask your age.', 'Alcohol affects young bodies more. The age is different in each country.'],
  ['Calling an ambulance costs money.', 'Ambulances are free (hospital costs are separate). Call only in real emergencies.', 'Anyone can get help quickly. Some areas have #7119 for advice if you\'re not sure.'],
  ['Parks often have no trash cans. Take your garbage home.', 'Japanese parks and streets have few trash cans. Carry a bag.', 'With trash cans, people throw home garbage there and crows make a mess.'],
  ['In some areas you get on the bus at the front, in others at the back.', 'Pay-first buses: get on at the front. Pay-when-leaving buses: get on at the back or middle.', 'Payment differs by area and bus company. Watch others and copy them.'],
  ['In Japanese shops, it\'s normal to bargain on prices.', 'Prices are fixed at supermarkets and convenience stores. People don\'t bargain.', 'Prices are shown so everyone pays the same.'],
  ['In apartments, you can always keep pets freely.', 'Many apartments ban pets or need the landlord\'s OK. Check your contract.', 'Noise, smells, and allergies can trouble other residents.'],
  ['Garbage sorting is the same everywhere in Japan.', 'It differs by city and town. When you move, check the local rules.', 'Each town has different facilities and recycling methods.'],
];

// [question, [choices…], explain, why]   ※ choices[0] が ダメなこと
const DAME_QUIZZES = [
  ['On the train, which is NOT OK?', ['Talking loudly on the phone', 'Reading a book', 'Quiet music with earphones'], 'Make calls after you get off. Use messages if urgent.', 'Voices carry in small spaces, and others can\'t relax.'],
  ['Putting out garbage, which is NOT OK?', ['Mixing different kinds of garbage', 'Checking the garbage calendar', 'Asking a neighbor when unsure'], 'Mixed garbage won\'t be collected and is left behind.', 'Each type is processed differently; mixed garbage can\'t be recycled.'],
  ['On an apartment balcony, which is NOT OK?', ['Dropping water or cigarette ash below', 'Drying laundry', 'Keeping plant pots'], 'It dirties the laundry and balcony of people below.', 'Floors are connected, so it bothers the people below.'],
  ['On a bicycle, which is NOT OK?', ['Riding after drinking alcohol', 'Wearing a helmet', 'Using a light at night'], 'After drinking, you can\'t ride a bike either. Everyone is asked to wear a helmet.', 'Bikes are vehicles too, and accidents can hurt people.'],
  ['At an onsen, which is NOT OK?', ['Putting your towel in the water', 'Pouring water on yourself before entering', 'Tying up long hair'], 'Keep your towel out of the water — on your head or outside.', 'To keep the shared water clean.'],
  ['At the supermarket, which is NOT OK?', ['Eating in the store before paying', 'Lining up at the register', 'Using an eco bag'], 'Don\'t eat before paying. Eat after the register.', 'Items belong to the store until you pay.'],
  ['In a hospital waiting room, which is NOT OK?', ['Talking loudly on the phone', 'Showing your insurance card', 'Waiting until your name is called'], 'Make calls outside. Wait quietly in hospitals.', 'Sick people are resting there.'],
  ['On a bus, which is NOT OK?', ['Walking before the bus stops', 'Touching your IC card', 'Pressing the stop button'], 'Stand up after the bus fully stops.', 'Sudden braking can make you fall and get hurt.'],
  ['In a park, which is NOT OK? (in many parks)', ['BBQ or fireworks without permission', 'Resting on a bench', 'Taking garbage home'], 'In many parks, using fire is banned or needs permission.', 'Risk of fire and burns, and smoke bothers neighbors.'],
  ['After a big earthquake, which is NOT OK?', ['Using the elevator to escape', 'Protecting your head and going outside', 'Walking to the evacuation center'], 'Use the stairs after an earthquake.', 'Elevators can stop and trap you inside.'],
];

// [question, [choices…], talk]
const SURVEYS = [
  ['How is garbage sorting in your country?', ['More detailed than Japan', 'About the same', 'Less or none'], 'Ask someone with a different answer how it works!'],
  ['In your country, do people talk on the phone on trains or buses?', ['Yes, normally', 'Sometimes', 'No'], 'How did you feel when you came to Japan?'],
  ['In your country, do you tip at restaurants?', ['Yes', 'Sometimes', 'No'], 'How much? How is service in Japan?'],
  ['In your country, do you take off shoes at home?', ['Yes', 'Depends on the home', 'No'], 'Do you use slippers? Toilet slippers?'],
  ['Which Japanese rule is hardest?', ['Garbage sorting', 'Train & bus manners', 'Getting along with neighbors'], 'What is hard? Ask Japanese people for tips!'],
  ['What do you usually use to get around?', ['Bicycle', 'Train / bus', 'Walking / car'], 'Any trouble?'],
  ['Have you been to a local festival or event?', ['Yes', 'I want to go', 'Not yet'], 'What was it like? Where did you find the information?'],
  ['Do you greet your neighbors?', ['Often', 'Sometimes', 'Rarely'], 'How did it start? How do people greet in your country?'],
];

const FORMATS = {
  choice: { name: '3-choice quiz', desc: 'Pick 1 of 3' },
  ox: { name: 'True or false', desc: 'Yes or no — be quick!' },
  dame: { name: 'Which is NOT OK?', desc: 'Pick the thing you must not do' },
  survey: { name: 'Survey', desc: 'No right answer! Everyone who answers +1' },
};
const TWISTS = {
  speed: { name: 'Speed', desc: 'The 3 fastest correct players get +1 more' },
  bonus: { name: 'Bonus', desc: 'Correct answers move 2× squares' },
};
const OX = ['Yes', 'No'];

module.exports = { SQUARES, CATEGORIES, QUIZZES, OX_QUIZZES, DAME_QUIZZES, SURVEYS, FORMATS, TWISTS, OX };
