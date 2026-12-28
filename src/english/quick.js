// Three quick games for each age: look and decide, find what does not belong, and say it out loud.
// Yes or no: [picture, the line Pip says, is it true, what is true instead]
const LOOK = {
  a5: [['ocean-turtle', 'The turtle is swimming.', true], ['cafe-teapot', 'The teapot is red.', false, 'It is green.'], ['park-balloons', 'The dog has three balloons.', true],
    ['ocean-crab', 'The crab is blue.', false, 'It is red.'], ['moon-ladder', 'The moon is sleeping.', true], ['valley-bridge', 'The elephant is under the bridge.', false, 'It is on the bridge.']],
  a8: [['town-garden', 'The hedgehog is watering the sunflowers.', true], ['valley-key', 'The bird is holding the key in its foot.', false, 'The key is in its beak.'], ['cozy-picnic-bear', 'The bear and the dog are having a picnic.', true],
    ['cafe-tent', 'The lamp is behind the cats.', false, 'It is in front of them.'], ['park-cakes', 'There are more than two cupcakes.', true], ['moon-scope', 'The fox is looking at the grass.', false, 'It is looking at the sky.']],
  a11: [['cozy-boba-panda', 'The customer is shorter than the shopkeeper.', true], ['fantasy-dino-jungle', 'Both dinosaurs have three horns.', false, 'Only the purple one does. “Both” means the two of them.'], ['char-astro-cat', 'The cat isn’t standing on anything.', true],
    ['reef-chest', 'The treasure chest has been locked.', false, 'It is wide open.'], ['moon-garden', 'The astronaut is taking care of some flowers.', true], ['future-robo-puppy', 'The puppy is too tired to play.', false, 'It is flying after a ball.']],
  a14: [['bldg-tokyo-street', 'Someone has left a bicycle outside the shop.', true], ['cozy-ramen-shop', 'The food is being served indoors.', false, 'It is a street stall, so the food is served outdoors.'], ['char-chill-capybara', 'The capybara couldn’t look more relaxed.', true],
    ['park-jump', 'The dog is skating without any protection.', false, 'It is wearing a helmet.'], ['valley-balloon', 'The balloon has already taken off.', true], ['reef-bottle', 'The message has been taken out of the bottle.', false, 'It is still inside.']],
};
// Ages 5 to 7, odd one out: the first word does not belong with the other three. Words and voices come from words.js.
const ODD = [['rocket', 'whale', 'crab', 'turtle'], ['door', 'bike', 'train', 'submarine'], ['shoe', 'cake', 'cupcakes', 'mango'], ['elephant', 'moon', 'planet', 'astronaut'], ['octopus', 'teapot', 'clock', 'bed'], ['umbrella', 'dragon', 'unicorn', 'mermaid']];
// From 8, fix it: [picture, sentence, the wrong word, the right word, why]
const FIX = {
  a8: [['cozy-boba-panda', 'She have a small red bag.', 'have', 'has', 'With he, she and it, say “has”.'], ['park-cakes', 'I can see three cupcake on the plate.', 'cupcake', 'cupcakes', 'More than one? Add an “s”.'],
    ['park-cheer', 'Yesterday we go to the park.', 'go', 'went', '“Yesterday” is the past, and “go” becomes “went”.'], ['ocean-whale', 'A whale is big than a crab.', 'big', 'bigger', 'To compare two things, say “bigger than”.'],
    ['ocean-turtle', 'The turtle can swims very well.', 'swims', 'swim', 'After “can”, use the simple word: can swim.'], ['cafe-tent', 'Are you afraid from the dark?', 'from', 'of', 'We say “afraid of” something.']],
  a11: [['moon-home', 'I have lived here since five years.', 'since', 'for', '“For” goes with a length of time. “Since” needs a starting point: since 2020.'], ['cafe-umbrella', 'If it rain tomorrow, we’ll stay inside.', 'rain', 'rains', 'After “if”, use the present: “if it rains”.'],
    ['char-kpop-idol', 'She is the better singer in the whole school.', 'better', 'best', 'One against everyone in a group: “the best”.'], ['cafe-books', 'I was read when the phone rang.', 'read', 'reading', 'It was in the middle of happening: “was reading”.'],
    ['cafe-clock', 'Hurry! There isn’t many time left.', 'many', 'much', 'You can’t count time like apples, so say “much”.'], ['garden-robot', 'One of my robots are broken.', 'are', 'is', 'The sentence is about one robot, so say “is”.']],
  a14: [['party-letter', 'I look forward to hear from you.', 'hear', 'hearing', 'In “look forward to”, the next verb takes -ing.'], ['future-sky-train', 'Despite the train was late, we arrived on time.', 'Despite', 'Although', '“Despite” takes a noun: “despite the delay”. Before a whole sentence, use “although”.'],
    ['cafe-teapot', 'She gave me an useful tip.', 'an', 'a', '“Useful” starts with a “y” sound, so it takes “a”.'], ['cozy-cloud-cafe', 'The report must be finish by Friday.', 'finish', 'finished', 'Someone has to do it: “must be” + finished.'],
    ['char-chill-capybara', 'I wish I have more free time.', 'have', 'had', 'After “I wish”, step back in time for something that is not true now.'], ['moon-ladder', 'I’m not used to get up so early.', 'get', 'getting', '“Be used to” means it feels normal, and it takes -ing.']],
};
// Say it: [picture, what is happening, the line to say, a wrong line, why not, another wrong line, why not]. The youngest hear Pip and say it with him.
const SAY = {
  a5: [['char-pocket-fox', 'You meet a friend.', 'Hello! I’m happy to see you!'], ['park-cakes', 'Would you like a cupcake?', 'Yes, please!'], ['party-letter', 'Someone gives you a letter.', 'Thank you!'],
    ['park-catch', 'You have a ball.', 'Let’s play together!'], ['valley-gate', 'The door is too heavy.', 'Can you help me, please?'], ['cozy-cat-room', 'It is time for bed.', 'Good night!']],
  a8: [['cafe-books', 'You find a new word in your book.', 'What does this word mean?', 'What means this word?', 'Start with “What does …”.', 'This word is bad.', 'Nobody can help you with that. Ask a question.'],
    ['park-catch', 'Some children are playing, and you want to play too.', 'Can I play with you?', 'Give me the ball!', 'That is an order. Ask nicely.', 'Can I play you?', 'You need a small word: play with you.'],
    ['cafe-clock', 'Your friend is waiting. You are ten minutes late.', 'I’m sorry I’m late!', 'You are too early!', 'Your friend was on time. Who was late?', 'Sorry for late me!', 'Almost! Say “I’m sorry I’m late”.'],
    ['party-table', 'It is your friend’s birthday, and you have a present.', 'Happy birthday! This is for you.', 'Happy New Year!', 'Look at the candles. What day is it?', 'Where is my cake?', 'Give first! It is your friend’s day.'],
    ['cozy-boba-panda', 'You want to buy a drink.', 'How much is it, please?', 'How many is it?', '“How many” is for counting. For a price, say “how much”.', 'It is how much?', 'In a question, “how much” comes first.'],
    ['cozy-cat-room', 'Your head hurts. You want to tell a grown-up.', 'I don’t feel well.', 'I’m fine, thanks.', 'Then nobody knows you need help.', 'I no feel good.', 'Use “don’t”: I don’t feel …']],
  a11: [['garden-robot', 'Someone is talking too fast for you.', 'Could you say that again, please?', 'What?', 'It works with friends, but it can sound rude.', 'Again say, please.', 'Start with “Could you …”, and put “again” after “that”.'],
    ['park-cheer', 'Your friend has just won a prize.', 'Congratulations! You deserve it.', 'You were lucky.', 'That takes the win away from your friend.', 'Congratulation for you win.', 'It is always “congratulations”, with an “s”.'],
    ['party-band', 'You are invited to a party, but you can’t go.', 'I’d love to, but I’m busy on Saturday.', 'No.', 'Clear, but cold. Say something kind and give a reason.', 'I love to but I busy.', 'Use “I’d love to” and “I’m busy”.'],
    ['char-gamer-pop', 'You want to use your friend’s headphones.', 'Do you mind if I use your headphones?', 'I’m using your headphones.', 'You are telling, not asking.', 'You mind me headphones?', 'Start with “Do you mind if I …”.'],
    ['future-hover-board', 'A friend has been very quiet all day.', 'Are you okay? Do you want to talk?', 'Stop being sad.', 'Feelings don’t stop on command. Offer to listen.', 'Why you are quiet?', 'In a question, turn it around: “Why are you …”. A softer start is better here.'],
    ['fantasy-dragon-pagoda', 'Your friend hated the film. You enjoyed it.', 'I see what you mean, but I liked it.', 'You’re wrong.', 'It is an opinion. Nobody is wrong.', 'I am not agree.', '“Agree” is a verb: “I don’t agree”.']],
  a14: [['cozy-cloud-cafe', 'You are on a video call, and the sound keeps cutting out.', 'Sorry, you’re breaking up. Could you repeat that?', 'I can’t listen you.', 'Say “I can’t hear you”. Listening is something you choose to do.', 'Speak properly!', 'It is the connection, not the person.'],
    ['bldg-tokyo-street', 'A shop assistant offers to help. You only want to look around.', 'I’m just looking, thanks.', 'I only watch.', 'You watch something that moves. In a shop, you are “looking”.', 'Leave me alone.', 'They are being helpful. A smile and “thanks” is enough.'],
    ['future-space-cafe', 'The waiter brings coffee, but you asked for tea.', 'I think there’s been a mistake. I ordered tea.', 'This is wrong!', 'True, but it sounds angry and doesn’t say what you need.', 'I am ordering tea before.', 'It is finished, so use the past: “I ordered”.'],
    ['future-crystal-train', 'You aren’t sure that this is the right train.', 'Excuse me, does this train go to the airport?', 'This train, airport?', 'People may understand, but a full question is safer.', 'Is this train go to the airport?', '“Go” needs “does”, not “is”.'],
    ['party-letter', 'You applied for a job two weeks ago and heard nothing.', 'I’m writing to ask about my application.', 'Did you forget me?', 'It sounds hurt. Say why you are writing.', 'I write for ask my application.', 'Use “I’m writing to ask about …”.'],
    ['cafe-teapot', 'Your friend is worried about an exam tomorrow.', 'You’ve worked hard. You’ll be fine.', 'It’s an easy exam.', 'Not for your friend. That can make the worry bigger.', 'You will good luck.', 'Say “Good luck!” or “You’ll be fine”.']],
};
const zip = (id, list, make) => list.map((row, i) => ({ ...make(row), voice: `${id}-${i + 1}` }));
export const QUICK = Object.fromEntries(['a5', 'a8', 'a11', 'a14'].map(age => [age, [
  { id: 'look', name: 'Yes or no?', art: LOOK[age][0][0], items: zip(`look-${age}`, LOOK[age], ([art, text, yes, why]) => ({ art, text, yes, why })) },
  age === 'a5' ? { id: 'odd', name: 'Odd one out', art: 'moon-rocket', items: ODD.map(words => ({ words })) }
    : { id: 'fix', name: 'Fix it', art: 'garden-robot', items: FIX[age].map(([art, text, wrong, right, why]) => ({ art, text, wrong, right, why })) },
  { id: 'say', name: 'Say it!', art: { a5: 'char-pocket-fox', a8: 'party-table', a11: 'park-cheer', a14: 'future-space-cafe' }[age], items: zip(`speak-${age}`, SAY[age], ([art, when, line, ...bad]) => ({ art, when, line, wrong: bad.length ? [[bad[0], bad[1]], [bad[2], bad[3]]] : [] })) },
]]));
