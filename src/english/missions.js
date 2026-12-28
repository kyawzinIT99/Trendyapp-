// English Missions with Trendy Pip. Every word is written and checked by hand: nothing here is made by an AI while a child plays.
// In each list of options the first one is right; the page shuffles them. `go` options are all fine and lead to different parts.
// Spots in a picture are [x, y, half width, half height], as parts of its width and height.
import { readTerm } from './term/read.js';
import a5 from './term/a5.js';
import a8 from './term/a8.js';
import a11 from './term/a11.js';
import a14 from './term/a14.js';

export const AGES = [
  { id: 'a5', ages: '5–7', name: 'Hear it, find it, paint it' },
  { id: 'a8', ages: '8–10', name: 'Solve a small mystery' },
  { id: 'a11', ages: '11–13', name: 'Choose what happens next' },
  { id: 'a14', ages: '14–18', name: 'English for real life' },
];

export const POTS = { red: '#ef4a45', blue: '#3c8fd9', yellow: '#ffcf33', green: '#3fae6b' };

const FIRST = [
  // ---------- 5 to 7 ----------
  {
    id: 'red-boat', age: 'a5', title: 'The Red Boat', art: 'reef-light', about: 'Things by the sea',
    words: [['boat', 'It goes on the water.', '⛵'], ['sun', 'It is bright and warm.', '☀️'], ['lighthouse', 'A tall house with a light for ships.', '🗼']],
    steps: [
      { k: 'tap', art: 'reef-light', text: 'Find the boat!', voice: 'boat-1', spot: [.78, .67, .2, .21] },
      { k: 'tap', art: 'reef-light', text: 'Where is the sun?', voice: 'boat-2', spot: [.51, .55, .16, .13] },
      { k: 'tap', art: 'reef-light', text: 'Find the tall lighthouse!', voice: 'boat-3', spot: [.22, .47, .17, .41] },
      { k: 'paint', art: 'reef-light', text: 'Paint the boat red!', voice: 'boat-4', colour: 'red', spots: [{ at: [.78, .67, .2, .21], seed: [.65, .795] }] },
      { k: 'pick', text: 'Which picture has a boat?', voice: 'boat-5', pics: true, options: [['valley-boat', 'A frog in a boat'], ['town-train', 'A train'], ['park-cakes', 'Cakes']] },
      { k: 'say', art: 'reef-light', text: 'A red boat!', voice: 'boat-6' },
    ],
    end: 'You found the boat and painted it red.', try: 'Find three red things in your home. Say them in English.',
  },
  {
    id: 'three-balloons', age: 'a5', title: 'Three Balloons', art: 'park-balloons', about: 'Colours and counting',
    words: [['balloon', 'It is round and it can fly.', '🎈'], ['dog', 'An animal that says woof.', '🐕'], ['three', 'One, two, ...', '3️⃣']],
    steps: [
      { k: 'tap', art: 'park-balloons', text: 'Find the red balloon!', voice: 'loon-1', spot: [.84, .25, .1, .11] },
      { k: 'tap', art: 'park-balloons', text: 'Find the yellow balloon!', voice: 'loon-2', spot: [.72, .155, .1, .12] },
      { k: 'tap', art: 'park-balloons', text: 'Where is the dog?', voice: 'loon-3', spot: [.36, .6, .24, .31] },
      { k: 'paint', art: 'park-balloons', text: 'Paint a balloon green!', voice: 'loon-4', colour: 'green', spots: [
        { at: [.595, .24, .085, .1], seed: [.6, .28] }, { at: [.72, .155, .095, .11], seed: [.74, .2] }, { at: [.84, .25, .09, .1], seed: [.86, .29] }] },
      { k: 'pick', text: 'Which picture has a dog?', voice: 'loon-5', pics: true, options: [['town-bike', 'A dog on a bike'], ['ocean-turtle', 'A turtle'], ['park-bike', 'A rabbit on a bike']] },
      { k: 'say', art: 'park-balloons', text: 'One, two, three balloons!', voice: 'loon-6' },
    ],
    end: 'You counted three balloons and helped the dog.', try: 'Count the spoons in your kitchen in English.',
  },
  {
    id: 'sleepy-moon', age: 'a5', title: 'The Sleepy Moon', art: 'moon-ladder', about: 'Bedtime words',
    words: [['moon', 'You see it in the sky at night.', '🌙'], ['ladder', 'You climb up it.', '🪜'], ['star', 'It is small and bright in the night sky.', '⭐']],
    steps: [
      { k: 'tap', art: 'moon-ladder', text: 'Find the sleepy moon!', voice: 'moon-1', spot: [.73, .3, .2, .28] },
      { k: 'tap', art: 'moon-ladder', text: 'Where is the ladder?', voice: 'moon-2', spot: [.5, .65, .13, .21] },
      { k: 'tap', art: 'moon-ladder', text: 'Find the little star!', voice: 'moon-3', spot: [.25, .76, .16, .18] },
      { k: 'paint', art: 'moon-ladder', text: 'Paint the star yellow!', voice: 'moon-4', colour: 'yellow', spots: [{ at: [.25, .76, .16, .18], seed: [.24, .66] }] },
      { k: 'pick', text: 'Which picture has a moon?', voice: 'moon-5', pics: true, options: [['valley-lantern', 'A flower lamp under the moon'], ['town-garden', 'A garden in the day'], ['ocean-whale', 'A whale and a rainbow']] },
      { k: 'say', art: 'moon-ladder', text: 'Good night, little star!', voice: 'moon-6' },
    ],
    end: 'The star is yellow, and the moon can sleep.', try: 'Tonight, say good night in English to three things in your room.',
  },

  // ---------- 8 to 10 ----------
  {
    id: 'missing-cupcake', age: 'a8', title: 'The Missing Cupcake', art: 'town-bakery', about: 'Saying what people were doing',
    words: [['missing', 'Not in the place where it should be.'], ['clue', 'A small thing that helps you solve a mystery.'], ['deliver', 'To take something to a person or a house.'], ['surprise', 'Something you did not know was going to happen.']],
    steps: [
      { k: 'pick', art: 'town-bakery', text: 'Rabbit baked four cupcakes this morning. She looked away for one minute. Now there are only three!', ask: 'What happened?', options: [['One cupcake is missing.'], ['Two cupcakes are missing.', 'Four cakes, and three are left. How many are gone?'], ['All the bread is missing.', 'Read it again. The bread is still there.']] },
      { k: 'pick', text: 'You ask three friends. Hedgehog says, “I was watering my sunflowers.” Raccoon says, “I was buying balloons.” Squirrel says, “I was delivering letters.”', ask: 'Who was working in a garden?', pics: true, options: [['town-garden', 'Hedgehog'], ['party-balloons', 'Raccoon'], ['party-letter', 'Squirrel']] },
      { k: 'pick', text: 'Here is a clue! There is an envelope on the bakery floor.', ask: 'Who was in the bakery?', pics: true, options: [['party-letter', 'Squirrel'], ['party-balloons', 'Raccoon', 'Raccoon had balloons. Who carries envelopes?'], ['town-garden', 'Hedgehog', 'Hedgehog had a watering can. Who carries envelopes?']] },
      { k: 'build', art: 'party-letter', text: 'Ask Squirrel a polite, clear question.', answer: 'Did you take the cupcake ?', extra: ['took'], tip: 'After “Did”, use the short verb: take.' },
      { k: 'pick', art: 'party-letter', text: '“Yes, I did,” says Squirrel. “Rabbit wrapped it, and I delivered it to Mouse. Today is her birthday! Rabbit forgot.”', ask: 'Why did Squirrel take the cupcake?', options: [['Because it was a present for Mouse.'], ['Because he was hungry.', 'He did not eat it. Who got the cupcake?'], ['Because he wanted to be a baker.', 'Look at the word “birthday”.']] },
      { k: 'say', art: 'party-table', text: 'It was a birthday surprise!', voice: 'say-cupcake' },
    ],
    end: 'Nobody was a thief. It was a present all the time.', try: 'Ask someone at home: “What were you doing at eight o’clock this morning?”',
  },
  {
    id: 'garden-door', age: 'a8', title: 'The Locked Garden Door', art: 'valley-gate', about: 'Where things are, and asking nicely',
    words: [['locked', 'Closed, and you need a key to open it.'], ['over', 'Across the top of something.'], ['borrow', 'To use something and then give it back.'], ['riddle', 'A question with a clever answer.']],
    steps: [
      { k: 'pick', art: 'valley-gate', text: 'You find an old door in the garden wall. You push it. You pull it. It does not open.', ask: 'What do you need?', options: [['A key, because the door is locked.'], ['An umbrella, because it is raining.', 'Look at the little hole in the lock.'], ['A ladder, because the door is high.', 'The door is right in front of you. Look at the lock.']] },
      { k: 'pick', art: 'valley-bridge', text: 'A note on the wall says: “Go over the bridge. Do not go under it! Ask the bird with the big beak.”', ask: 'Which way do you go?', options: [['I walk across the top of the bridge.'], ['I swim below the bridge.', 'Below means under. The note says not to go under it.'], ['I walk around the river.', 'The note says to go over the bridge.']] },
      { k: 'pick', art: 'valley-key', text: 'There is the bird!', ask: 'Where is the key?', options: [['It is hanging from the bird’s beak.'], ['It is under the bird’s foot.', 'Look higher, near the big orange beak.'], ['It is behind the tree.', 'You can see it. It is in front of the leaves.']] },
      { k: 'build', art: 'valley-key', text: 'You want to use the key and give it back. Ask nicely.', answer: 'Could I borrow your key please ?', extra: ['lend'], tip: 'You borrow from someone. They lend to you.' },
      { k: 'pick', art: 'valley-key', text: '“Of course,” says the bird, “if you solve my riddle. I have hands, but I cannot clap. What am I?”', ask: 'What is the answer?', options: [['A clock'], ['A monkey', 'A monkey can clap! Think of something on a wall.'], ['A glove', 'Close! But a glove is for a hand. What shows the time?']] },
      { k: 'say', art: 'valley-gate', text: 'Thank you for your help!', voice: 'say-door' },
    ],
    end: 'Click! The door opens, and the garden is full of flowers.', try: 'Borrow something today. Ask for it in English.',
  },
  {
    id: 'bottle-letter', age: 'a8', title: 'The Letter in the Bottle', art: 'reef-bottle', about: 'Following steps in order',
    words: [['tallest', 'Taller than all the others.'], ['until', 'Up to the time when something happens.'], ['point', 'To show where something is.'], ['treasure', 'Very special things, often hidden.']],
    steps: [
      { k: 'pick', art: 'reef-bottle', text: 'There is a letter inside the bottle: “First, go to the tallest building by the sea. Then wait until the sun goes down. Last, look where the light points.”', ask: 'What do you do first?', options: [['Go to the tallest building.'], ['Look at the light.', 'That comes last. Look for the word “First”.'], ['Wait for the evening.', 'That comes second. Look for the word “First”.']] },
      { k: 'pick', text: 'You look around the beach.', ask: 'Which picture shows the right place?', pics: true, options: [['reef-light', 'A lighthouse'], ['ocean-crab', 'A sandcastle'], ['park-mango', 'A juice table']] },
      { k: 'pick', art: 'reef-light', text: 'It is three o’clock in the afternoon. The letter says “wait until the sun goes down”.', ask: 'What do you do now?', options: [['I wait for the evening.'], ['I start looking now.', 'The sun is still up. “Until” tells you when the waiting stops.'], ['I come back in the morning.', 'In the morning the sun comes up. When does it go down?']] },
      { k: 'build', art: 'reef-light', text: 'The light turns on! Tell your friend what you see.', answer: 'The light is pointing at the water .', extra: ['points'], tip: 'It is happening now: is + pointing.' },
      { k: 'go', art: 'reef-chest', text: 'You find a treasure chest! Inside is a note: “Take one shell. Leave one thing for the next explorer.”', ask: 'What are you going to leave?', options: [['A drawing', 'draw'], ['A kind letter', 'letter']] },
      { id: 'draw', k: 'pick', art: 'reef-chest', text: 'You draw a picture of the lighthouse.', ask: 'Which sentence tells your plan?', options: [['I am going to leave a drawing.'], ['I left a drawing last year.', 'That is the past. Your plan is in the future.'], ['I leave drawings every day.', 'That is a habit. This is one plan.']], to: 'last' },
      { id: 'letter', k: 'pick', art: 'reef-chest', text: 'You write a letter to someone you do not know.', ask: 'Which one is kind and clear?', options: [['Hello! I hope you enjoy the treasure too.'], ['Go away. This is mine.', 'That is not kind to the next explorer.'], ['Hello you treasure too.', 'Some words are missing. Which one is a full sentence?']], to: 'last' },
      { id: 'last', k: 'say', art: 'reef-chest', text: 'First, then, last. I did it!', voice: 'say-bottle' },
    ],
    end: 'You followed every step, and the next explorer will smile.', try: 'Teach someone to make your favourite snack. Use first, then and last.',
  },

  // ---------- 11 to 13 ----------
  {
    id: 'last-lantern', age: 'a11', title: 'The Last Lantern', art: 'festival-lantern-parade', about: 'Telling a story and staying calm',
    words: [['crowd', 'A lot of people together in one place.'], ['platform', 'The place where you wait for a train.'], ['let go', 'To stop holding something.'], ['as soon as', 'Immediately after something happens.']],
    steps: [
      { k: 'go', art: 'festival-lantern-parade', text: 'Tonight you are carrying the last lantern to the festival on the hill. Your train leaves in five minutes. Then you notice a small boy, alone in the crowd. He is crying.', ask: 'What do you do?', options: [['Stop and talk to him', 'stop'], ['Run and find help at the station', 'run']] },
      { id: 'stop', k: 'pick', art: 'festival-lantern-parade', text: 'You kneel down so that your face is level with his.', ask: 'What is the best thing to say first?', options: [['Hi. Are you okay? Who did you come with?'], ['Why are you crying? Stop it.', 'He is frightened. An order will not help him to talk.'], ['You should be more careful.', 'That is advice for later. Right now he needs to feel safe.']], to: 'story' },
      { id: 'run', k: 'pick', art: 'future-crystal-train', text: 'At the station you hear: “The train to Lantern Hill will now leave from platform four, not platform two.” You turn round. The boy has followed your light!', ask: 'Where does your train leave from?', options: [['Platform four'], ['Platform two', 'Listen for “not”. The platform has changed.'], ['It has already left', '“Will leave” is the future. You still have time.']], to: 'story' },
      { id: 'story', k: 'pick', art: 'festival-lantern-parade', text: '“I was holding my sister’s hand,” he says, “but I let go when the music started.”', ask: 'What do we know?', options: [['He lost his sister when the music began.'], ['He came to the festival alone.', 'He was holding someone’s hand. Whose?'], ['His sister does not like music.', 'He does not say that. What happened when the music started?']] },
      { k: 'build', art: 'festival-lantern-parade', text: 'Make him feel better.', answer: 'Don’t worry . We’ll find her together .', extra: ['found'], tip: '“We’ll” is “we will”. After it, use the short verb: find.' },
      { k: 'go', art: 'festival-lantern-parade', text: 'The crowd is getting bigger.', ask: 'How will you find his sister?', options: [['Describe her to a guard', 'guard'], ['Lift the lantern high', 'lift']] },
      { id: 'guard', k: 'pick', art: 'festival-lantern-parade', text: 'The guard asks, “What does she look like?”', ask: 'Which answer helps the most?', options: [['She’s about twelve, with long black hair and a red coat.'], ['She likes noodles and music.', 'That is what she likes. The guard needs to know how she looks.'], ['She looks like a nice person.', 'True, but half the crowd looks nice! Give age, hair and clothes.']], to: 'last' },
      { id: 'lift', k: 'pick', art: 'festival-lantern-parade', text: 'You hold the lantern above your head. Everyone turns to look. A girl in a red coat starts running.', ask: 'Which sentence tells this part of the story?', options: [['As soon as I lifted the lantern, she saw us.'], ['As soon as I will lift the lantern, she sees us.', 'It has already happened, so use the past.'], ['I lifted the lantern until she was born.', '“Until” is wrong here. Which words mean “immediately after”?']], to: 'last' },
      { id: 'last', k: 'say', art: 'festival-lantern-parade', text: 'We’ll find her together.', voice: 'say-lantern' },
    ],
    end: 'The boy hugs his sister. The whole crowd walks up the hill with you, and the last lantern arrives first.', try: 'Tell someone about a time you got lost. Use “I was …ing when …”.',
  },
  {
    id: 'deep-signal', age: 'a11', title: 'The Signal Under the Sea', art: 'future-holo-sub', about: 'Working things out: must, might, can’t',
    words: [['signal', 'A sound or light that sends a message.'], ['might', 'Maybe, but you are not sure.'], ['must be', 'You are almost sure, because there are clues.'], ['stuck', 'Not able to move.']],
    steps: [
      { k: 'pick', art: 'future-holo-sub', text: 'You are the pilot of a small yellow submarine. At 400 metres, the radio makes a sound: three short beeps, then silence. Three short beeps, then silence.', ask: 'You are not sure what it is. What do you say?', options: [['It might be a message.'], ['It is definitely a message.', 'You have only one clue. Which word means “maybe”?'], ['It can’t be a message.', '“Can’t be” means you are sure it is not. Are you?']] },
      { k: 'go', art: 'future-holo-sub', text: 'The sound is coming from a dark cave. You have enough air for one hour.', ask: 'What do you do?', options: [['Follow the sound now', 'follow'], ['Call the base first', 'base']] },
      { id: 'follow', k: 'pick', art: 'reef-ray', text: 'You turn on your lights. The beeps get louder and faster.', ask: 'What does that tell you?', options: [['We must be getting closer.'], ['We must be getting further away.', 'If you were further away, the sound would be quieter.'], ['The radio must be off.', 'You can hear it, so it can’t be off.']], to: 'found' },
      { id: 'base', k: 'pick', art: 'future-holo-sub', text: '“Base, this is Yellow One,” you begin.', ask: 'Which report is the clearest?', options: [['We can hear a repeated signal from a cave. We have one hour of air.'], ['There’s a thing in a place. It’s weird.', 'What thing? What place? The base can’t see what you see.'], ['Help! Help! Help!', 'You are not in danger. Tell them what you know.']], to: 'found' },
      { id: 'found', k: 'pick', art: 'reef-ray', text: 'Inside the cave is a young ray. Its tail is caught in an old net, and a lost camera is beeping beside it. When it sees you, it stops moving and watches your hands.', ask: 'How does the ray probably feel?', options: [['It must be frightened, but it wants to trust you.'], ['It must be angry, because it is attacking you.', 'It stopped moving. Is that an attack?'], ['It can’t be real.', 'You can see it clearly. Look at what it does.']] },
      { k: 'build', art: 'reef-ray', text: 'Give your partner a careful instruction.', answer: 'Cut the net slowly so it doesn’t get hurt .', extra: ['slow'], tip: '“Slowly” tells us how to cut.' },
      { k: 'say', art: 'reef-ray', text: 'It might be a message!', voice: 'say-signal' },
    ],
    end: 'The ray swims one circle around your submarine, then disappears into the blue. The camera was its call for help.', try: 'Look out of the window at a stranger’s bag. What might be inside it? What can’t be inside it?',
  },
  {
    id: 'skate-park', age: 'a11', title: 'New at the Skate Park', art: 'future-hover-board', about: 'Disagreeing kindly and saying sorry',
    words: [['nervous', 'A little afraid of what is going to happen.'], ['join in', 'To do something with a group.'], ['fair', 'Right and equal for everyone.'], ['apologise', 'To say that you are sorry.']],
    steps: [
      { k: 'pick', art: 'future-hover-board', text: 'There is a new kid at the skate park. She keeps looking at your group, then at her shoes. Her board is old, and she hasn’t tried the ramp yet.', ask: 'How does she probably feel?', options: [['Nervous. She’d like to join in.'], ['Bored. She wants to go home.', 'She keeps looking at the group. What might she want?'], ['Angry. She hates skating.', 'She brought a board! Look at what she does with her eyes.']] },
      { k: 'go', art: 'char-skate-shiba', text: 'Your friend Max laughs. “Look at that board! Is it from a museum?” A few people laugh too.', ask: 'What do you do?', options: [['Say something to Max', 'max'], ['Go and talk to her', 'her']] },
      { id: 'max', k: 'pick', art: 'char-skate-shiba', text: 'You want Max to stop, but you don’t want a fight.', ask: 'What do you say?', options: [['Come on, Max, that’s not fair. We were all new once.'], ['You’re the worst person here.', 'Now you are attacking him. Talk about what he did.'], ['Ha ha, good one.', 'That tells Max it is okay. It isn’t, is it?']], to: 'try' },
      { id: 'her', k: 'pick', art: 'future-hover-board', text: 'You skate over to her.', ask: 'What is a friendly way to start?', options: [['Hey, I’m Sam. Do you want to have a go with us?'], ['Can you even skate?', '“Even” makes this sound rude.'], ['You must to skate with us.', 'After “must” there is no “to”. And it’s an order, not an invitation.']], to: 'try' },
      { id: 'try', k: 'pick', art: 'future-hover-board', text: 'Her name is Noor. She takes a deep breath, and then she does the best jump anyone has seen all year. Max’s mouth falls open.', ask: 'What can Max say if he wants to apologise well?', options: [['I’m sorry I laughed at your board. That was mean.'], ['Sorry if you were upset.', '“If you were upset” puts it on her. What did he do?'], ['It was only a joke.', 'That is an excuse, not an apology.']] },
      { k: 'build', art: 'char-skate-shiba', text: 'Noor smiles and offers Max some help.', answer: 'If you want , I can teach you .', extra: ['will'], tip: '“If you want” needs no “will”.' },
      { k: 'say', art: 'char-skate-shiba', text: 'We were all new once.', voice: 'say-skate' },
    ],
    end: 'By the evening, Max is learning the jump. He falls nine times. Noor claps for the tenth.', try: 'Invite someone to join in today. Use “Do you want to … with us?”',
  },

  // ---------- 14 to 18 ----------
  {
    id: 'order-food', age: 'a14', title: 'Ordering With an Allergy', art: 'bldg-tokyo-street', about: 'Being clear and polite about something important',
    words: [['allergic to', 'Food or another thing makes your body ill.'], ['contain', 'To have something inside.'], ['instead of', 'In the place of something else.'], ['the bill', 'The paper that shows how much you pay.']],
    steps: [
      { k: 'talk', art: 'bldg-tokyo-street', text: 'You are travelling with friends. The restaurant is small and busy, and you can’t eat peanuts.', who: 'Waiter', line: 'Hi there! Are you ready to order?', options: [
        ['Almost. Could I ask about the noodles first?', 'Friendly and clear. “Could I ask about…” works in any restaurant.'],
        ['Yes. Give me noodles.', '“Give me” sounds like an order. Try “Could I have…”, and don’t forget to ask about peanuts.'],
        ['I am agree.', 'We say “I agree”, but here he is asking if you know what you want.']] },
      { k: 'talk', art: 'bldg-tokyo-street', who: 'Waiter', line: 'Sure, what would you like to know?', options: [
        ['I’m allergic to peanuts. Do the noodles contain any?', 'Say the allergy first, then ask. Nobody can misunderstand this.'],
        ['I don’t really like peanuts.', 'That sounds like taste, not danger. He may not check with the kitchen.'],
        ['Is it healthy?', 'Healthy food can still have peanuts in it. Name the problem.']] },
      { k: 'talk', art: 'bldg-tokyo-street', who: 'Waiter', line: 'I don’t think so. It should be fine.', options: [
        ['Sorry, could you check with the kitchen? It’s quite serious.', '“I don’t think so” is not a yes. You stayed polite and safe.'],
        ['Okay, thanks.', 'He isn’t sure. With an allergy, “should be fine” isn’t enough.'],
        ['You are wrong!', 'You don’t know that yet, and he may stop helping. Ask him to check.']] },
      { k: 'talk', art: 'bldg-tokyo-street', who: 'Waiter', line: 'I’ve checked, and the sauce does have peanuts. We can use garlic sauce, though.', options: [
        ['Great, I’ll have the garlic sauce instead, please.', '“I’ll have…” is what people really say when they order.'],
        ['I will to have garlic.', 'After “will” there is no “to”: “I’ll have…”.'],
        ['So bring the sauce with peanuts.', 'Careful! That’s the one that could make you ill.']] },
      { k: 'build', art: 'bldg-tokyo-street', text: 'You have finished, and it was delicious. Ask to pay.', answer: 'Could we have the bill please ?', extra: ['pay'], tip: 'In American English, people say “the check”.' },
      { k: 'say', art: 'bldg-tokyo-street', text: 'I’m allergic to peanuts.', voice: 'say-food' },
    ],
    end: 'You ate well, stayed safe, and the waiter wrote “no peanuts” on the menu for the next guest.', try: 'Order your next meal at home in English. Change one thing with “instead of”.',
  },
  {
    id: 'missed-train', age: 'a14', title: 'The Missed Connection', art: 'future-sky-train', about: 'Solving a travel problem',
    words: [['connection', 'The next train or flight on your journey.'], ['delayed', 'Later than planned.'], ['valid', 'Accepted, so you can use it.'], ['available', 'Free for you to use or have.']],
    steps: [
      { k: 'pick', art: 'future-sky-train', text: 'Your first train arrived 40 minutes late. On the board you read: “10:15 City Line: departed. Next service 11:45.”', ask: 'What has happened?', options: [['My next train has already left.'], ['My next train is waiting for me.', '“Departed” means it has gone.'], ['My next train is 40 minutes late.', 'Your first train was late. What does “departed” mean?']] },
      { k: 'talk', art: 'future-sky-train', text: 'You go to the help desk.', who: 'Station staff', line: 'Next, please. How can I help?', options: [
        ['Hi. My train was delayed, so I’ve missed my connection.', 'Reason first, then the result. She understands in one sentence.'],
        ['You made me late!', 'It isn’t her fault, and she is the person who can help you.'],
        ['I have a problem of train.', 'She can guess, but it’s vague. What exactly went wrong?']] },
      { k: 'talk', art: 'future-sky-train', who: 'Station staff', line: 'I’m sorry about that. The next one is at 11:45.', options: [
        ['Is my ticket still valid for that one?', 'Exactly the right question. A new ticket could cost you money.'],
        ['Okay, bye!', 'Wait! Do you know if you can use the same ticket?'],
        ['My ticket is very valid.', '“Valid” is yes or no, not “very”. And you need to ask, not tell.']] },
      { k: 'talk', art: 'future-sky-train', who: 'Station staff', line: 'It is, but you’ll need to change at Riverside, platform six.', options: [
        ['Sorry, did you say platform six or sixteen?', 'Checking a number is a strong skill, not a weak one.'],
        ['Yes yes, I know.', 'If you’re not sure, now is the time to check.'],
        ['What?', 'It works with friends, but it can sound rude. Say which part you missed.']] },
      { k: 'build', art: 'future-sky-train', text: 'Send a message to the friend who is meeting you.', answer: 'I’ll be about an hour and a half late .', extra: ['hours'], tip: 'We say “an hour and a half”.' },
      { k: 'say', art: 'future-sky-train', text: 'Is my ticket still valid?', voice: 'say-train' },
    ],
    end: 'You are on the 11:45 with the same ticket and a hot drink. Your friend replies: “No problem. See you soon!”', try: 'Explain today’s plan to someone in English. Then change one thing and explain why.',
  },
  {
    id: 'first-interview', age: 'a14', title: 'Your First Interview', art: 'cozy-boba-panda', about: 'Talking about yourself with real examples',
    words: [['strength', 'Something you are good at.'], ['reliable', 'People can trust you to do what you say.'], ['handle', 'To deal with something difficult.'], ['shift', 'The hours that you work in one day.']],
    steps: [
      { k: 'talk', art: 'cozy-boba-panda', text: 'You want a weekend job at a busy drinks shop. The manager smiles and shakes your hand.', who: 'Manager', line: 'Thanks for coming. Tell me a little about yourself.', options: [
        ['I’m in my last year at school, and I’ve helped at our school café for a year.', 'Short, true and useful for this job. You chose what matters to her.'],
        ['I was born, and then I went to school, and I like sleeping.', 'Funny, but it doesn’t help her. Pick facts that fit the job.'],
        ['I am the best person in the world.', 'Big words need proof. What have you really done?']] },
      { k: 'talk', art: 'cozy-boba-panda', who: 'Manager', line: 'What would you say is your biggest strength?', options: [
        ['I’m reliable. I haven’t missed a café shift all year.', 'A strength and the proof. That’s hard to forget.'],
        ['I’m good at everything.', 'Nobody is! One strength with one example is stronger.'],
        ['I don’t know.', 'It’s okay to think. Say “That’s a good question. Let me think for a moment.”']] },
      { k: 'talk', art: 'cozy-boba-panda', who: 'Manager', line: 'Imagine a customer is angry because the drink is wrong. What do you do?', options: [
        ['I’d apologise, make a new one, and check it’s right this time.', 'Three clear steps. “I’d” shows you are imagining the situation.'],
        ['I’d explain that it’s not my fault.', 'It may be true, but the customer still has the wrong drink.'],
        ['I will angry too.', 'You need “be”: “I will be angry”. But staying calm is the better answer!']] },
      { k: 'talk', art: 'cozy-boba-panda', who: 'Manager', line: 'Great. Do you have any questions for me?', options: [
        ['Yes. What does a normal Saturday shift look like?', 'It shows you’re already thinking about doing the work well.'],
        ['No.', 'A question shows interest. Always bring one.'],
        ['How much holiday do I get?', 'A fair question, but not the first one. Ask about the work before you ask about time off.']] },
      { k: 'build', art: 'cozy-boba-panda', text: 'Finish politely.', answer: 'Thank you for your time . I look forward to hearing from you .', extra: ['hear'], tip: 'After “look forward to”, use the -ing form.' },
      { k: 'say', art: 'cozy-boba-panda', text: 'I’m reliable, and I learn fast.', voice: 'say-job' },
    ],
    end: 'Two days later your phone rings. “Can you start on Saturday?”', try: 'Say one strength of yours and one true example, out loud, in under 20 seconds.',
  },
  // ---------- for the second week ----------
  {
    id: 'thirsty-flowers', age: 'a5', title: 'The Thirsty Flowers', art: 'town-garden', about: 'In the garden',
    words: [['flower', 'It grows in the garden and smells nice.', '🌻'], ['butterfly', 'It is small, it has wings, and it flies.', '🦋'], ['cloud', 'It is in the sky, and it brings rain.', '☁️']],
    steps: [
      { k: 'tap', art: 'town-garden', text: 'Find the flowers!', voice: 'flow-1', spot: [.73, .45, .28, .24] },
      { k: 'tap', art: 'town-garden', text: 'Where is the butterfly?', voice: 'flow-2', spot: [.4, .15, .14, .14] },
      { k: 'tap', art: 'town-garden', text: 'Find the watering can!', voice: 'flow-3', spot: [.42, .76, .17, .13] },
      { k: 'paint', art: 'town-garden', text: 'Paint the cloud blue!', voice: 'flow-4', colour: 'blue', spots: [{ at: [.74, .12, .18, .1], seed: [.74, .12] }] },
      { k: 'pick', text: 'Which picture has flowers?', voice: 'flow-5', pics: true, options: [['party-market', 'A mouse with sunflowers'], ['moon-rings', 'A planet'], ['reef-ray', 'A sea animal']] },
      { k: 'say', art: 'town-garden', text: 'Drink up, little flowers!', voice: 'flow-6' },
    ],
    end: 'The flowers had a big drink, and the cloud is blue.', try: 'Give a plant some water. Say: “Drink up!”',
  },
  {
    id: 'robot-gardener', age: 'a8', title: 'The Robot Gardener', art: 'garden-robot', about: 'Too much, how many and enough',
    words: [['pour', 'To make water come out of a cup or a can.'], ['ripe', 'Ready to pick and eat.'], ['enough', 'As much as you need.'], ['gardener', 'A person who looks after plants.']],
    steps: [
      { k: 'pick', art: 'garden-robot', text: 'Beep is a robot, and today he is the new gardener. He starts to pour all his water on one tiny flower!', ask: 'What do you tell him?', options: [['Stop! That’s too much water!'], ['Stop! That’s too many water!', 'We can’t count water one by one, so we say “too much”.'], ['Stop! That’s not enough water!', 'He is using all of it. Is that a little or a lot?']] },
      { k: 'pick', art: 'garden-robot', text: 'A sign says: “Pumpkins are ripe when they are orange.” Beep has found a green one and an orange one.', ask: 'Which one can he pick?', options: [['The orange one, because it is ripe.'], ['The green one, because it is ripe.', 'Read the sign again. Which colour means ripe?'], ['Both of them.', 'One of them is not ready yet. Which colour is it?']] },
      { k: 'pick', art: 'garden-robot', text: '“Now I need carrots for my soup,” says Beep. You want to know the number.', ask: 'What do you ask?', options: [['How many carrots do you need?'], ['How much carrots do you need?', 'You can count carrots: one, two, three. So we say “how many”.'], ['How old are your carrots?', 'That is a funny question! You want the number.']] },
      { k: 'build', art: 'garden-robot', text: '“One hundred!” says Beep. You look at the little garden. Tell him the problem.', answer: 'We don’t have enough carrots .', extra: ['much'], tip: '“Enough” comes before the thing: enough carrots.' },
      { k: 'pick', art: 'garden-robot', text: 'Beep stops. “Something is moving near my wheels! It is very slow, and it carries its house on its back.”', ask: 'What is it?', options: [['A snail'], ['A bee', 'A bee is fast, and it flies.'], ['A pumpkin', 'A pumpkin can’t move by itself!']] },
      { k: 'say', art: 'garden-robot', text: 'Not too much, not too little!', voice: 'say-robot' },
    ],
    end: 'The little flower stands up again. Beep makes soup with four carrots, and there is enough for everyone.', try: 'Look in your kitchen. Ask “How many …?” and “How much …?”',
  },
  {
    id: 'dragon-rumour', age: 'a11', title: 'The Dragon Rumour', art: 'future-mech-dragon', about: 'Checking what you read online',
    words: [['rumour', 'A story people repeat that may not be true.'], ['source', 'Where a piece of information comes from.'], ['proof', 'Something that shows a fact is true.'], ['spread', 'To reach more and more people.']],
    steps: [
      { k: 'pick', art: 'future-mech-dragon', text: 'A message lands in your group chat: “A REAL dragon is on the school roof!!! Send this to EVERYONE before it gets deleted!”', ask: 'What is the best reason to be careful?', options: [['It wants you to share it fast, before you can think.'], ['It is about a school.', 'Lots of true messages are about schools. What does it push you to do?'], ['It is a short message.', 'Short messages can be true. What does it push you to do?']] },
      { k: 'go', art: 'future-mech-dragon', text: 'Your friend Ploy has already sent it to thirty people. A rumour can spread quickly, and you want proof.', ask: 'What do you do first?', options: [['Look closely at the photo', 'photo'], ['Ask Ploy who took it', 'ask']] },
      { id: 'photo', k: 'pick', art: 'future-mech-dragon', text: 'You make the photo bigger. The dragon has metal plates and small round screws.', ask: 'What can you say?', options: [['It can’t be alive, because it has metal parts.'], ['It must be alive, because it’s smiling.', 'A toy can smile too. What is its body made of?'], ['It can’t be metal, because it has wings.', 'Planes have wings, and they are metal. Look at the screws.']], to: 'truth' },
      { id: 'ask', k: 'pick', art: 'future-mech-dragon', text: '“My cousin’s friend sent it to me,” says Ploy. “No, he didn’t see it himself.”', ask: 'How good is this source?', options: [['Weak. Nobody we know has actually seen it.'], ['Strong. Three people have shared it.', 'Sharing is not the same as seeing.'], ['Strong. A cousin is family.', 'Family can be wrong too. Who really saw the dragon?']], to: 'truth' },
      { id: 'truth', k: 'pick', art: 'future-mech-dragon', text: 'On the school website, you find it: the robot club has built a model dragon for Friday’s show.', ask: 'What do you write in the chat?', options: [['It’s a model! The robot club built it. Here’s the school page.'], ['Ploy, you’re a liar.', 'She believed it, so she didn’t lie. Share the facts and the source.'], ['There was never any dragon.', 'There is one, but it is a model. Be exact.']] },
      { k: 'build', art: 'future-mech-dragon', text: 'Ploy asks what she should do next time.', answer: 'Always check before you share .', extra: ['sharing'], tip: 'After “before you”, use the simple verb.' },
      { k: 'say', art: 'future-mech-dragon', text: 'Always check before you share!', voice: 'say-rumour' },
    ],
    end: 'On Friday, the model dragon opens its wings. Ploy writes: “This one is true. I saw it myself!”', try: 'Find one surprising headline today. Ask: who said it, and how do they know?',
  },
  {
    id: 'group-project', age: 'a14', title: 'The Group Project', art: 'cozy-boba-panda', about: 'Solving a problem in a team',
    words: [['deadline', 'The latest time that something must be finished.'], ['contribute', 'To give your part to a shared piece of work.'], ['at least', 'That number or more.'], ['suggest', 'To offer an idea for others to think about.']],
    steps: [
      { k: 'pick', art: 'cozy-boba-panda', text: 'Your teacher writes: “The deadline is Friday. Every member of the group must speak for at least two minutes.”', ask: 'What do you have to do?', options: [['Speak for two minutes or longer.'], ['Speak for two minutes or less.', '“At least” sets the smallest amount, not the biggest.'], ['Choose one person to speak.', '“Every member” means each of you.']] },
      { k: 'talk', art: 'cozy-boba-panda', text: 'You meet your group at a café.', who: 'Dan', line: 'Sorry, everyone. I haven’t started my part yet.', options: [
        ['Thanks for telling us. What’s making it difficult?', 'You stay calm and look for the cause. Now Dan can be honest.'],
        ['You always ruin everything.', '“Always” attacks the person. Talk about this problem, not about him.'],
        ['Oh, never mind.', 'It sounds kind, but Friday is still coming and nothing has changed.']] },
      { k: 'talk', art: 'cozy-boba-panda', who: 'Dan', line: 'I work every evening, and I don’t know where to begin.', options: [
        ['How about doing the pictures instead? That part is shorter.', '“How about” with an -ing verb is a friendly way to suggest something.'],
        ['How about to do the pictures?', 'Good idea, but after “how about” we use -ing: “how about doing”.'],
        ['That’s your problem.', 'You share one project, so it is a problem for the whole group.']] },
      { k: 'go', art: 'cozy-boba-panda', text: 'Dan likes the idea, but he can’t finish before Thursday night. That is very close to the deadline.', ask: 'What do you do?', options: [['Plan a practice for Thursday night', 'practice'], ['Ask the teacher for more time', 'teacher']] },
      { id: 'practice', k: 'pick', art: 'cozy-boba-panda', text: 'You write to the group.', ask: 'Which message works best?', options: [['Let’s practise online on Thursday at 8:30 p.m. Does that work for everyone?'], ['Let’s practise sometime soon.', 'Friendly, but nobody knows when.'], ['Be online on Thursday. Don’t be late.', 'It is an order, and it has no time in it.']], to: 'plan' },
      { id: 'teacher', k: 'pick', art: 'cozy-boba-panda', text: 'You write to your teacher.', ask: 'Which message works best?', options: [['Would it be possible to present on Monday? We’ve had to change who does what.'], ['We need Monday.', 'It is clear, but it sounds like an order. Ask, and give your reason.'], ['Sorry, sorry, sorry! We are terrible!', 'One “sorry” is plenty. What do you need, and why?']], to: 'plan' },
      { id: 'plan', k: 'build', art: 'cozy-boba-panda', text: 'It works! Later, the teacher asks how you did it.', answer: 'We shared the work so that everyone could contribute .', extra: ['contributing'], tip: 'After “could”, use the simple verb.' },
      { k: 'say', art: 'cozy-boba-panda', text: 'Does that work for everyone?', voice: 'say-team' },
    ],
    end: 'Dan’s pictures get the loudest applause. He speaks for three whole minutes.', try: 'Suggest one plan to a friend today. Use “How about …ing?” and “Does that work for you?”',
  },
  {
    id: 'birthday-table', age: 'a5', title: 'The Birthday Table', art: 'party-table', about: 'Party words',
    words: [['cake', 'It is sweet, and we eat it on a birthday.', '🎂'], ['candle', 'It is small and bright. Blow it out!', '🕯️'], ['present', 'You open it on your birthday.', '🎁']],
    steps: [
      { k: 'tap', art: 'party-table', text: 'Find the big cake!', voice: 'cake-1', spot: [.5, .58, .27, .22] },
      { k: 'tap', art: 'party-table', text: 'Where are the candles?', voice: 'cake-2', spot: [.5, .29, .2, .11] },
      { k: 'tap', art: 'party-table', text: 'Find the purple present!', voice: 'cake-3', spot: [.87, .65, .14, .15] },
      { k: 'paint', art: 'party-table', text: 'Paint the table green!', voice: 'cake-4', colour: 'green', spots: [{ at: [.5, .88, .5, .09], seed: [.49, .91] }] },
      { k: 'pick', text: 'Which picture has cakes?', voice: 'cake-5', pics: true, options: [['park-cakes', 'Three cupcakes'], ['town-train', 'A train'], ['ocean-crab', 'A crab']] },
      { k: 'say', art: 'party-table', text: 'Happy birthday to you!', voice: 'cake-6' },
    ],
    end: 'The table is green, and the party can start.', try: 'Sing “Happy birthday” in English to someone, or to a toy!',
  },
  {
    id: 'slow-clock', age: 'a8', title: 'The Slow Clock', art: 'cafe-clock', about: 'Telling the time',
    words: [['half past', 'Thirty minutes after the hour.'], ['quarter past', 'Fifteen minutes after the hour.'], ['watch', 'A small clock you wear on your arm.'], ['on time', 'Not early and not late.']],
    steps: [
      { k: 'pick', art: 'cafe-clock', text: 'The clock in the café says four o’clock. Your watch says half past four. Your watch is right!', ask: 'What is wrong with the clock?', options: [['It is thirty minutes slow.'], ['It is fifteen minutes slow.', '“Half past” is thirty minutes after the hour.'], ['It is thirty minutes fast.', 'Four o’clock comes before half past four, so the clock is behind.']] },
      { k: 'pick', art: 'town-train', text: 'Your train leaves at quarter past five. You need twenty minutes to walk to the station.', ask: 'When can you leave and still catch it?', options: [['At ten to five.'], ['At quarter past five.', 'That is when the train leaves! You need time to walk.'], ['At five past five.', 'Then you arrive at twenty-five past five. The train is gone.']] },
      { k: 'build', art: 'cafe-clock', text: 'You want to be sure. Ask the waiter.', answer: 'What time does the train leave ?', extra: ['leaves'], tip: 'After “does”, use the simple word: leave.' },
      { k: 'pick', art: 'cafe-clock', text: 'A little bird looks out of the clock. “I’m sorry! I was sleeping when the clock stopped.”', ask: 'What happened first?', options: [['The bird fell asleep.'], ['The clock stopped.', 'The bird was already sleeping when that happened.'], ['The train left.', 'Not yet! You still have time.']] },
      { k: 'pick', art: 'cafe-clock', text: 'You help the bird. Now the clock must say half past four.', ask: 'Where does the long hand go?', options: [['To the six.'], ['To the twelve.', 'That is for “o’clock”. We need thirty minutes.'], ['To the three.', 'That is “quarter past”, only fifteen minutes.']] },
      { k: 'say', art: 'town-train', text: 'We’re right on time!', voice: 'say-clock' },
    ],
    end: 'You catch the train. Far behind you, a little bird sings five times.', try: 'Three times today, look at a clock and say the time in English.',
  },
  {
    id: 'noodle-stall', age: 'a11', title: 'One Night at the Noodle Stall', art: 'cozy-ramen-shop', about: 'Helping customers politely',
    words: [['spicy', 'With a strong, hot taste, like chilli.'], ['recommend', 'To say that something is good for someone.'], ['avoid', 'To stay away from something.'], ['right away', 'Now, without waiting.']],
    steps: [
      { k: 'pick', art: 'cozy-ramen-shop', text: 'Chef Bo runs the best noodle stall in town. Tonight he can only whisper: “I’ve lost my voice. Could you take the orders?”', ask: 'What does he need?', options: [['Someone to talk to the customers.'], ['Someone to look for his hat.', 'It’s on his head! What can’t he do tonight?'], ['Someone to eat the noodles.', 'Nice idea! But “take the orders” means asking people what they want.']] },
      { k: 'go', art: 'cozy-ramen-shop', text: 'The first customer looks worried. “I can’t eat anything spicy. What do you recommend?”', ask: 'What do you do?', options: [['Suggest the vegetable noodles', 'veg'], ['Check with Chef Bo first', 'check']] },
      { id: 'veg', k: 'pick', art: 'cozy-ramen-shop', text: '“What’s in them?” asks the customer.', ask: 'Which answer helps most?', options: [['They’re made with vegetables and egg, and they aren’t spicy.'], ['It’s just food.', 'That doesn’t help someone who has to be careful.'], ['They make with vegetables.', 'The noodles don’t cook themselves! Say “they’re made with”.']], to: 'cold' },
      { id: 'check', k: 'pick', art: 'cozy-ramen-shop', text: 'Chef Bo writes on a card: “Vegetable noodles: fine. Red soup: VERY hot!”', ask: 'What do you tell the customer?', options: [['Try the vegetable noodles, and avoid the red soup.'], ['Try the red soup.', 'Here “hot” means spicy. That is the wrong bowl!'], ['The soup is red.', 'True, but what should the customer do?']], to: 'cold' },
      { id: 'cold', k: 'pick', art: 'cozy-ramen-shop', text: 'Another customer has waited for twenty minutes, and now her noodles are cold.', ask: 'What do you say?', options: [['I’m so sorry. I’ll bring you a hot bowl right away.'], ['It’s not my fault.', 'Maybe not, but she is still hungry. What can you do for her?'], ['You can wait again.', 'She has waited long enough. Say sorry and fix it.']] },
      { k: 'build', art: 'cozy-ramen-shop', text: '“How was it?” Chef Bo writes at midnight.', answer: 'Everyone who tried the noodles loved them .', extra: ['which'], tip: 'Use “who” for people and “which” for things.' },
      { k: 'say', art: 'cozy-ramen-shop', text: 'What do you recommend?', voice: 'say-noodles' },
    ],
    end: 'Every bowl is empty. Chef Bo writes one more word on his card: “Partners?”', try: 'Recommend a dish to someone today. Say what it’s made with.',
  },
  {
    id: 'lost-backpack', age: 'a14', title: 'The Lost Backpack', art: 'future-crystal-train', about: 'Describing something you have lost',
    words: [['lost property', 'The place where lost things are kept.'], ['proof of identity', 'Something official that shows who you are.'], ['zip', 'It opens and closes a bag or a jacket.'], ['badge', 'A small sign you fix to clothes or a bag.']],
    steps: [
      { k: 'pick', art: 'future-crystal-train', text: 'You are home. Your backpack is not. The website says: “Lost property is open until 6 p.m. Please bring proof of identity.”', ask: 'What should you take with you?', options: [['A card or document that shows who you are.'], ['A photo of the train.', 'They need to know who you are, not which train it was.'], ['Money for a new ticket.', 'Nothing here is about paying. What does “identity” mean?']] },
      { k: 'talk', art: 'future-crystal-train', text: 'You reach the desk at 5:40.', who: 'Clerk', line: 'Good afternoon. What have you lost?', options: [
        ['A backpack. I left it on the 3:20 train from Riverside.', 'What, which train and where from. They can start looking now.'],
        ['My bag is gone! This is terrible!', 'They can hear that you are upset, but they still need the facts.'],
        ['I have lost my bag yesterday.', 'With “yesterday”, use the past: “I lost my bag yesterday”.']] },
      { k: 'talk', art: 'future-crystal-train', who: 'Clerk', line: 'Could you describe it for me?', options: [
        ['It’s dark green, with a broken zip and a cat badge on the front.', 'Colour, one problem and one special thing. Nobody else’s bag is like that.'],
        ['It’s a normal bag.', 'There are twenty “normal” bags on the shelf. What makes yours different?'],
        ['It has the colour green.', 'We say “it’s green”. And add something special about it.']] },
      { k: 'go', art: 'future-crystal-train', text: 'The clerk puts two dark green backpacks on the desk. Both have a cat badge!', ask: 'How do you prove which one is yours?', options: [['Say what is inside', 'inside'], ['Call the phone you left in it', 'phone']] },
      { id: 'inside', k: 'pick', art: 'future-crystal-train', text: '“What should I find inside?” asks the clerk.', ask: 'Which answer helps most?', options: [['There should be a chemistry book and a blue lunch box in it.'], ['There are some things in it.', 'Every bag has “some things”. Name two of them.'], ['That’s private.', 'It’s your right, but then they can’t be sure that it is yours.']], to: 'thanks' },
      { id: 'phone', k: 'pick', art: 'future-crystal-train', text: 'You borrow the desk phone and call your number. The bag on the left starts to sing.', ask: 'What do you say?', options: [['That’s mine! The one on the left.'], ['Which one is mine?', 'You know that now. Which bag is ringing?'], ['Somebody should answer that.', 'It’s your phone!']], to: 'thanks' },
      { id: 'thanks', k: 'build', art: 'future-crystal-train', text: 'Thank the clerk. Say what almost happened.', answer: 'If you hadn’t kept it , I would have lost everything .', extra: ['didn’t'], tip: 'For a past that did not happen: “if you hadn’t kept it”.' },
      { k: 'say', art: 'future-crystal-train', text: 'You’ve saved my day!', voice: 'say-lost' },
    ],
    end: 'You walk out with your backpack. The lunch box needs a very good wash.', try: 'Describe an object in your room without naming it. Can someone guess it?',
  },
];

// A week for each age: a mission, then three real things to do, then the words come back.
// Every day is a picture that turns to full colour when it is finished. Each thing to do is [picture, words, voice].
const START = {
  a5: [
    { mission: 'red-boat' },
    { name: 'Good night!', art: 'cozy-cat-room', acts: [['cozy-picnic-bear', 'Say good night to a toy!', 'do-toy'], ['cozy-cat-room', 'Say good night to your bed!', 'do-bed'], ['moon-home', 'Say good night to the moon!', 'do-moon']] },
    { mission: 'three-balloons' },
    { name: 'Look around!', art: 'party-balloons', acts: [['party-balloons', 'Find something round!', 'do-round'], ['town-bike', 'Find something blue!', 'do-blue'], ['park-cakes', 'Find something you can eat!', 'do-eat']] },
    { mission: 'sleepy-moon' },
    { name: 'Remember day', art: 'cafe-books', remember: true },
    { name: 'Move like me!', art: 'ocean-turtle', acts: [['ocean-turtle', 'Swim like a turtle!', 'do-swim'], ['park-jump', 'Jump up high!', 'do-jump'], ['park-cheer', 'Now shout: I did it!', 'do-shout']] },
    // Week 2
    { mission: 'thirsty-flowers' },
    { name: 'Count with me!', art: 'park-cakes', acts: [['park-cakes', 'Find three spoons!', 'do-spoons'], ['cool-sneaker-pop', 'Put on your shoes!', 'do-shoes'], ['party-band', 'Clap five times!', 'do-clap']] },
    { name: 'Momo’s Day', art: 'park-balloons', story: true },
    { name: 'Be kind', art: 'party-letter', acts: [['party-letter', 'Draw a picture for someone!', 'do-draw'], ['cafe-tent', 'Give it, and say: This is for you!', 'do-give'], ['cozy-picnic-bear', 'Give someone a big hug!', 'do-hug']] },
    { mission: 'birthday-table' },
    { name: 'Remember day', art: 'cafe-books', remember: true },
    { name: 'Show time!', art: 'party-band', acts: [['char-kpop-idol', 'Sing a song!', 'do-sing'], ['ocean-crab', 'Walk like a crab!', 'do-crab'], ['party-balloons', 'Now shout: I can speak English!', 'do-speak']] },
  ],
  a8: [
    { mission: 'missing-cupcake' },
    { name: 'Be the detective', art: 'cafe-clock', acts: [['cafe-clock', 'Ask someone: “What were you doing at four o’clock?”'], ['char-pocket-fox', 'Ask one more question: “Who were you with?”'], ['party-letter', 'Tell the story: “At four o’clock, she was …”']] },
    { mission: 'garden-door' },
    { name: 'Hide and find', art: 'valley-key', acts: [['valley-key', 'Hide something small in your home.'], ['party-letter', 'Write three clues. Use “over”, “behind” and “next to”.'], ['valley-bridge', 'Give someone the clues. Can they find it?']] },
    { mission: 'bottle-letter' },
    { name: 'Remember day', art: 'cafe-books', remember: true },
    { name: 'Teach a recipe', art: 'town-bakery', acts: [['town-bakery', 'Choose something easy to make. Say: “First, you need …”'], ['cafe-teapot', 'Explain it. Say: “Then, you …”'], ['park-cakes', 'Finish it. Say: “Last, you …” Did they understand?']] },
    // Week 2
    { mission: 'robot-gardener' },
    { name: 'Weather reporter', art: 'cafe-umbrella', acts: [['cafe-umbrella', 'Look outside. Say what the weather is like now.'], ['moon-scope', 'What about tomorrow? Say: “I think it will …”'], ['char-kpop-idol', 'Now say it all again, like a TV reporter!']] },
    { name: 'The Star That Fell', art: 'moon-scope', story: true },
    { name: 'Open a shop', art: 'town-bakery', acts: [['town-bakery', 'Put five things on a table. Give each one a price.'], ['park-mango', 'Ask a customer: “What would you like?”'], ['party-table', 'Sell something. Say: “Here you are. Thank you!”']] },
    { mission: 'slow-clock' },
    { name: 'Remember day', art: 'cafe-books', remember: true },
    { name: 'My best day', art: 'park-home', acts: [['park-home', 'Think of a great day. Where did you go?'], ['park-catch', 'Tell someone three things you did. “I went …, I saw …”'], ['party-letter', 'Draw that day. Write one sentence under it.']] },
  ],
  a11: [
    { mission: 'last-lantern' },
    { name: 'Guess who', art: 'char-claw-machine', acts: [['char-claw-machine', 'Choose a person you all know. Keep it secret.'], ['char-bubble-axolotl', 'Describe them in three sentences. No names!'], ['park-cheer', 'Did they guess? Now swap.']] },
    { mission: 'deep-signal' },
    { name: 'What’s that sound?', art: 'ocean-whale', acts: [['cozy-cloud-cafe', 'Close your eyes and listen for one minute.'], ['ocean-whale', 'Say what you heard: “It might be a …”'], ['moon-rover', 'Rule one out: “It can’t be a …, because …”']] },
    { mission: 'skate-park' },
    { name: 'Remember day', art: 'cafe-books', remember: true },
    { name: 'Two reasons why', art: 'fantasy-dragon-pagoda', acts: [['fantasy-dragon-pagoda', 'Name a film you love. Give two reasons.'], ['future-mech-dragon', 'Name one you don’t like. Give two reasons.'], ['park-catch', 'Ask someone: “Do you agree? Why?”']] },
    // Week 2
    { mission: 'dragon-rumour' },
    { name: 'Sell it!', art: 'cool-sneaker-pop', acts: [['cool-sneaker-pop', 'Choose something ordinary, like a sock.'], ['char-gamer-pop', 'Make a 30-second advert. Use “the best”, “easier” and “you’ll love”.'], ['party-balloons', 'Would anyone buy it? Ask them why, or why not.']] },
    { name: 'The Map in the Bottle', art: 'reef-bottle', story: true },
    { name: 'House on the moon', art: 'moon-home', acts: [['moon-home', 'Invent a house on the moon and draw it.'], ['moon-rover', 'Make three rules: “You must …”, “You mustn’t …”, “You don’t have to …”'], ['moon-garden', 'Explain one rule to someone. Why does it matter?']] },
    { mission: 'noodle-stall' },
    { name: 'Remember day', art: 'cafe-books', remember: true },
    { name: 'Hello, future me', art: 'bldg-future-city', acts: [['bldg-future-city', 'Imagine your life in ten years. Where will you live?'], ['future-hover-board', 'Say three things: “I’ll probably …”, “I might …”, “I won’t …”'], ['reef-chest', 'Write them down and hide the paper. Read it next year!']] },
  ],
  a14: [
    { mission: 'order-food' },
    { name: 'Live in English', art: 'future-space-cafe', acts: [['future-space-cafe', 'Change your phone to English for one hour.'], ['cafe-books', 'Find three useful words on your screen.'], ['char-gamer-pop', 'Use each word in a sentence of your own.']] },
    { mission: 'missed-train' },
    { name: 'Second take', art: 'char-kpop-idol', acts: [['char-kpop-idol', 'Record 20 seconds about your day.'], ['char-chill-capybara', 'Listen once. What could be clearer?'], ['party-band', 'Record it again. Hear the difference?']] },
    { mission: 'first-interview' },
    { name: 'Remember day', art: 'cafe-books', remember: true },
    { name: 'Write it politely', art: 'party-letter', acts: [['party-letter', 'Write three polite lines to a teacher or a manager.'], ['garden-robot', 'Read it out loud. Fix one thing that sounds rude or unclear.'], ['future-crystal-train', 'Read the final message again, with confidence.']] },
    // Week 2
    { mission: 'group-project' },
    { name: 'One-minute expert', art: 'moon-scope', acts: [['moon-scope', 'Choose something you know well.'], ['cafe-books', 'Explain it in one minute to someone who knows nothing about it.'], ['char-chill-capybara', 'Ask what wasn’t clear. Explain that part again.']] },
    { name: 'The Robot That Got It Wrong', art: 'bldg-future-city', story: true },
    { name: 'Both sides', art: 'fantasy-dino-jungle', acts: [['fantasy-dino-jungle', 'Choose a question, such as “Should schools ban phones?”'], ['future-mech-dragon', 'Say yes, and argue for one minute.'], ['cozy-picnic-bear', 'Now argue for no. Which side was stronger?']] },
    { mission: 'lost-backpack' },
    { name: 'Remember day', art: 'cafe-books', remember: true },
    { name: 'Plan a trip', art: 'valley-balloon', acts: [['valley-balloon', 'Choose a place you would love to visit.'], ['future-sky-train', 'Plan one day: “First we’ll …, and if it rains, we’ll …”'], ['bldg-tokyo-street', 'Present your plan. Would they come with you?']] },
  ],
};

// Weeks 1 and 2 are above. Weeks 3 to 13 come from their own files.
const TERM = Object.fromEntries(Object.entries({ a5, a8, a11, a14 }).map(([age, text]) => [age, readTerm(age, text)]));
export const MISSIONS = [...FIRST, ...Object.values(TERM).flatMap(t => t.missions)];
export const DAYS = Object.fromEntries(Object.entries(TERM).map(([age, t]) => [age, [...START[age], ...t.days]]));
export const WEEKS = Object.fromEntries(Object.entries(TERM).map(([age, t]) => [age, ['Hello, Pip!', 'Try it yourself', ...t.weeks]]));

export const missionOf = id => MISSIONS.find(m => m.id === id) || null;
// The step that follows, or null at the end. Parts that belong to the other choice are skipped by `to`.
export function nextStep(mission, at, goTo) {
  const to = goTo || mission.steps[at].to;
  if (to) return mission.steps.findIndex(s => s.id === to);
  return at + 1 < mission.steps.length ? at + 1 : null;
}
// How many steps are left on the shortest way to the end, so the bar at the top is honest.
export function stepsLeft(mission, at) {
  if (at === null) return 0;
  const step = mission.steps[at];
  if (step.k === 'go') return 1 + Math.min(...step.options.map(o => stepsLeft(mission, nextStep(mission, at, o[1]))));
  return 1 + stepsLeft(mission, nextStep(mission, at));
}
// Yes when the tap is on the thing, with a little room for small fingers.
export const onSpot = ([x, y, w, h], px, py) => ((px - x) / (w + .02)) ** 2 + ((py - y) / (h + .02)) ** 2 <= 1;
export const wordsKnown = done => MISSIONS.filter(m => done.includes(m.id)).flatMap(m => m.words.map(([word, means]) => ({ word, means, age: m.age })));
