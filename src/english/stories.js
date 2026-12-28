// One picture story for each age, told by Pip. Then the pictures are put in order, and a few questions follow.
// Questions: the first choice is right. The youngest choose a picture; the others read why a choice does not fit.
const scenes = (age, list) => list.map(([art, text], i) => ({ art, text, voice: `story-${age}-${i + 1}` }));
export const STORIES = {
  a5: { title: 'Momo’s Day', scenes: scenes('a5', [
    ['park-balloons', 'This is Momo. He has three balloons.'], ['park-jump', 'He jumps high! His friend claps.'],
    ['park-mango', 'Now they drink mango juice. Yum!'], ['park-home', 'The sun goes down. Momo goes home.']]),
  asks: [{ ask: 'What do they drink?', voice: 'story-a5-ask-1', pics: ['park-mango', 'cafe-teapot', 'reef-bottle'] }, { ask: 'Where does Momo go at the end?', voice: 'story-a5-ask-2', pics: ['park-home', 'ocean-whale', 'moon-rocket'] }] },
  a8: { title: 'The Star That Fell', scenes: scenes('a8', [
    ['moon-scope', 'One night, Fox saw a little star fall from the sky.'], ['char-pocket-fox', 'In the morning, he packed his blue bag and went to look for it.'],
    ['moon-ladder', '“I want to go home,” said the star. So they found a very long ladder.'], ['moon-comet', 'Now the star flies past every night, and it always says hello.']]),
  asks: [{ ask: 'How did Fox see the star?', options: [['With his telescope.'], ['From an aeroplane.', 'He was sitting on the grass. What was he looking through?'], ['In a book.', 'It really happened, in the sky. Look at the first picture.']] },
    { ask: 'Why did they need a ladder?', options: [['The star wanted to go home, up in the sky.'], ['Fox wanted to pick apples.', 'There are no apples in the story. Who wanted to go home?'], ['The bag was too heavy.', 'The bag was fine. Where does a star live?']] },
    { ask: 'What does the star do every night now?', options: [['It flies past and says hello.'], ['It sleeps in the blue bag.', 'It went home. What does Fox see at night?'], ['It falls down again.', 'It is happy in the sky now. What does it say?']] }] },
  a11: { title: 'The Map in the Bottle', scenes: scenes('a11', [
    ['reef-bottle', 'The bottle had travelled for years before the sea left it on our beach. Inside, there was a map.'], ['ocean-submarine', 'The captain didn’t ask any questions. She started the engine, and down we went.'],
    ['reef-octo', 'An octopus was playing a shell like a trumpet. “You’re late,” he said.'], ['reef-chest', 'The chest wasn’t full of gold. It was full of shells, and each one held the sound of a different sea.']]),
  asks: [{ ask: 'What does “You’re late” tell you about the octopus?', options: [['He had been expecting someone.'], ['He was frightened of the captain.', 'A frightened octopus would hide. This one was playing music.'], ['He wanted to go to bed.', 'Nothing in the story says so. When do we say “You’re late”?']] },
    { ask: 'What kind of person is the captain?', options: [['Someone who acts quickly.'], ['Someone who worries a lot.', 'She asked no questions at all. What did she do instead?'], ['Someone who hates the sea.', 'She drives a submarine! What did she do as soon as she saw the map?']] },
    { ask: 'Why was the treasure a surprise?', options: [['It was made of sounds, not gold.'], ['The chest was empty.', 'It was full of something. What did each shell hold?'], ['The octopus had stolen it.', 'He was waiting for them. Read the last page again.']] }] },
  a14: { title: 'The Robot That Got It Wrong', scenes: scenes('a14', [
    ['bldg-future-city', 'In a city where nothing ever went wrong, people had stopped talking to each other.'], ['future-space-cafe', 'Then a café robot began to make mistakes. It gave tea to people who had ordered coffee.'],
    ['cozy-picnic-bear', 'Strangers had to swap their drinks, and while they were swapping, they started to talk.'], ['garden-robot', 'Years later, the robot moved to a quiet garden. “I was never broken,” it said. “I only wanted to hear you talk.”']]),
  asks: [{ ask: 'Why did the robot serve the wrong drinks?', options: [['It wanted people to speak to each other.'], ['Its memory was damaged.', 'That is what everyone thought. What does it say in the garden?'], ['The café had run out of coffee.', 'People still swapped tea and coffee, so there was plenty of both.']] },
    { ask: 'What does “swap” mean here?', options: [['To give something and get something back.'], ['To drink something quickly.', 'They did something with each other first. What did each person need?'], ['To complain about something.', 'Nobody complains in the story. Who had the drink you wanted?']] },
    { ask: 'Which idea fits the story best?', options: [['A small mistake can bring people together.'], ['Robots should never work in cafés.', 'The robot helped the city. How did the people change?'], ['A perfect city is a happy city.', 'Nothing went wrong there, but what had people stopped doing?']] }] },
};
