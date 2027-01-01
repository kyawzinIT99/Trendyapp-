// Everything the report counts. The website, the server and the owner page all read this one list.
export const TOOLS = [
  ['Trendy Voice', [['voice.download', 'Android download button pressed']]],
  ['Celebration card', [['card.open', 'Card page opened'], ['card.film', 'Videos made'], ['card.share', 'Shared, or link copied'], ['card.save', 'Saved to a phone or computer'], ['card.lit', 'Sent cards lit up by a friend']]],
  ['Colouring and painting', [['color.start', 'Pictures started'], ['color.save', 'Saved, printed or shared']]],
  ['Drawing and scratch board', [['draw.start', 'Drawings started'], ['draw.save', 'Saved or shared']]],
  ['ID photo', [['id.open', 'Tool opened'], ['id.save', 'Saved, printed or shared']]],
  ['Worksheets and photo sheets', [['sheet.open', 'Worksheet page opened'], ['sheet.play', 'Played on screen'], ['sheet.save', 'Worksheets saved to print'], ['sheet.photos', 'Photo sheets saved to print']]],
  ['Stories', [['story.open', 'Stories opened'], ['story.end', 'Read or heard to the end']]],
  ['English Missions', [['english.open', 'Page opened'], ['english.telegram', 'Page opened from Telegram'], ['english.start', 'Missions started'], ['english.end', 'Missions finished'], ['english.words', 'Remember rounds finished'], ['english.bot', 'Asked for in the Telegram bot'], ['english.game', 'Word games finished'], ['english.story', 'Stories finished'], ['english.quick', 'Quick games finished'], ['english.day', 'Days of the three-month plan finished']]],
  ['Birthday cards', [['bday.open', 'Page opened'], ['bday.save', 'Saved or shared']]],
  ['Shop', [['shop.look', 'Books looked inside'], ['shop.buy', 'Buy button pressed']]],
];
export const ACTIONS = new Set(TOOLS.flatMap(([, list]) => list.map(([id]) => id)));
