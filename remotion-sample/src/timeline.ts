import data from './alignment.json';
export const FPS = 30;
const alignment = data.normalized_alignment ?? data.alignment;
const {characters, character_start_times_seconds: starts, character_end_times_seconds: ends} = alignment;
const script = characters.join('');
export type Word = {text: string; start: number; end: number};
export const words: Word[] = [...script.matchAll(/\S+/g)].map(match => ({
  text: match[0], start: starts[match.index!], end: ends[match.index! + match[0].length - 1],
}));
export function cue(phrase: string) {
  const index = script.toLowerCase().indexOf(phrase.toLowerCase());
  if (index < 0) throw new Error(`Missing speech cue: ${phrase}`);
  return starts[index];
}
export const sceneStarts = [0, cue('Its molecules'), cue('As more molecules'), cue('The water is still')];
export const escapeAt = cue('Some escape');
export const vapourAt = cue('water vapour');
export const durationInFrames = Math.ceil((ends.at(-1)! + 0.65) * FPS);
export const duration = durationInFrames / FPS;
export const captions: Word[][] = [];
let group: Word[] = [];
for (const word of words) {
  if (group.length && (group.map(w => w.text).join(' ').length + word.text.length + 1 > 31 || group.length >= 6)) {
    captions.push(group); group = [];
  }
  group.push(word);
  if (/[.?!]$/.test(word.text)) {captions.push(group); group = [];}
}
if (group.length) captions.push(group);
