import type { ThingId } from '@crewquest/pack-schema';

/** Small pictures of the things a story can leave lying about, 12 pixels a side. */

export const THING_SIZE = 12;

/** What each letter in the pictures is. A dot is clear. */
export const THING_COLOURS: Record<string, string> = {
  k: '#181430',
  w: '#ffffff',
  c: '#f8f0d8',
  s: '#b8c0d8',
  g: '#6c7494',
  r: '#e04c50',
  d: '#a02c44',
  o: '#f0903c',
  y: '#ffd848',
  n: '#8a5434',
  t: '#c88850',
  l: '#58b868',
  e: '#2f7a56',
  b: '#4c9ce8',
  u: '#3454a8',
  p: '#f088b8',
  v: '#8a50c8',
};

const art = (picture: string) => picture.trim().split(/\s+/);

export const THING_ART: Record<ThingId, string[]> = {
  bag: art(`
    ....kkkk.... ...k....k... ...k....k... .kkkkkkkkkk. .krrrrrrrrk. .kroorrrrrk.
    .krrrrrrrrk. .kddkyykddk. .krrkyykrrk. .krrrkkrrrk. .kddddddddk. .kkkkkkkkkk.`),
  book: art(`
    .kkkkkkkkk.. kuuuuuuuuuk. kubbbbbbbuk. kubyyyyybuk. kubbbbbbbuk. kubyyyybbuk.
    kubbbbbbbuk. kubbbbbbbuk. kuuuuuuuuuk. kcccccccccck kkcccccccck. .kkkkkkkkk..`),
  bottle: art(`
    .....kk..... ....knnk.... ....kllk.... ....kllk.... ...kllllk... ..klwllllk..
    ..klwllllk.. ..kcccccck.. ..kcrrrrck.. ..kcccccck.. ..kleeeelk.. ...kkkkkk...`),
  box: art(`
    ............ .kkkkkkkkkk. knttttttttnk kntttcctttnk kkkkkcckkkkk knnnnccnnnnk
    knttttttttnk knttttttttnk knttttttttnk knttttttttnk knnnnnnnnnnk .kkkkkkkkkk.`),
  cake: art(`
    ..y..y..y... ..b..r..b... ..b..r..b... .kkkkkkkkkk. kppppppppppk kpwpppwpppwk
    kcccccccccck kttttttttttk krrrrrrrrrrk kttttttttttk kkkkkkkkkkkk .ssssssssss.`),
  camera: art(`
    ............ ...kkkk..... ..kggggkkkk. kkkkkkkkkkkk kggggkkkgyyk kgggkssskggk
    kkkksbbbskkk kkkksbwbskkk kkkksbbbskkk kgggkssskggk kkkkkkkkkkkk ............`),
  clock: art(`
    .rr......rr. rrrkkkkkkrrr rrkwwwwwwkrr .kwwwwkwwwk. kwwwwwkwwwwk kwwwwwkwwwwk
    kwwwwwkkkwwk kwwwwwwwwwwk .kwwwwwwwwk. ..kwwwwwwk.. ..kkkkkkkk.. .kk......kk.`),
  coat: art(`
    ....kkkk.... ..kknccnkk.. .knntcctnnk. knnntccntnnk knknttnttnnk knkntntntknk
    knkntntntknk kckntnynnkck .kknttttnkk. ..kntnynnk.. ..kntntntk.. ..kkkkkkkk..`),
  cup: art(`
    ...s..s..... ..s..s...... ...s..s..... .kkkkkkkk... knnnnnnnnkk. krnnnnnnrkwk
    krrrrrrrrk.k krwrrrrrrk.k krwrrrrrrkk. krrrrrrrrk.. .krrrrrrk... ..kkkkkk....`),
  food: art(`
    ..y..y..y... .yky.yk.yy.. .yyyyyyyyyy. .yoyyoyyoyy. .kkkkkkkkkk. .krwrwrwrwk.
    .krwrwrwrwk. .krwrwrwrwk. ..krwrwrwk.. ..krwrwrwk.. ..krwrwrwk.. ..kkkkkkkk..`),
  guitar: art(`
    .........kk. ........ktyk .......ktyk. ......kttk.. .kkk.kttk... knookttk....
    kooottkkk... kookkoook... koookkoonk.. .koooooook.. ..knooonk... ...kkkkk....`),
  hat: art(`
    ............ ...kkkkkk... ..kuuuuuuk.. ..kubbuuuk.. ..kubuuuuk.. ..kuuuuuuk..
    ..kyyyyyyk.. ..kuuuuuuk.. kkkkkkkkkkkk kuuuuuuuuuuk .kkkkkkkkkk. ............`),
  key: art(`
    ............ .kkkk....... kyyyyk...... kykkyykkkkkk kyk.kyyyyyyk kykkyykkykyk
    kyyyyk..kkkk .kkkk....... ............ ............ ............ ............`),
  lamp: art(`
    ...kkkkkk... ..kyyyyyyk.. ..kywyyyyk.. .kyywyyyyyk. .kyyyyyyyyk. kooooooooook
    kkkkkkkkkkkk .....kk..... .....kk..... .....kk..... ...kkkkkk... ..kggggggk..`),
  letter: art(`
    ............ .kkkkkkkkk.. .kcccccccck. .kckkkkcckk. .kcccccccck. .kckkkkkkck.
    .kcccccccck. .kckkkkkcck. .kcccccccck. .kckkkccrck. .kcccccccck. .kkkkkkkkkk.`),
  microphone: art(`
    .......kkkk. ......kssssk .....kswsgsk .....kssgssk .....kgssssk .....kkgssk.
    ....kvkkkkk. ...kvvk..... ..kvvk...... .kvvk....... kvvk........ .kk.........`),
  phone: art(`
    ..kkkkkkkk.. ..kgggkggk.. ..kbbbbbbk.. ..kbwwwbbk.. ..kbwwwbbk.. ..kbbbbbbk..
    ..kbbbllbk.. ..kbblllbk.. ..kbbbbbbk.. ..kbbbbbbk.. ..kggkkggk.. ..kkkkkkkk..`),
  plant: art(`
    ....ll...ll. .ll.kll.ll.. ..llklkll... ...elllle... .ll.elle.ll. ..lleellll..
    ....eel..... ..kkkkkkkk.. ..kooooook.. ...krrrrk... ...krrrrk... ...kkkkkk...`),
  shoe: art(`
    ............ ............ .kkkk....... .ksssk...... .kssssk..... .ksswssk....
    .kssswsskkk. .kssssssssk. .kssssssssk. .kwkwwwwwwk. .kk.kkkkkkk. ............`),
  sign: art(`
    .kkkkkkkkkk. kyyyyyyyyyyk kykkkykkkkyk kyyyyyyyyyyk kykkkkkykkyk kyyyyyyyyyyk
    .kkkkkkkkkk. .....nn..... .....nn..... .....nn..... .....nn..... ....nnnn....`),
  speaker: art(`
    .kkkkkkkkkk. .kggggggggk. .kggkkkkggk. .kgkgsskkgk. .kgkkkkkkgk. .kggkkkkggk.
    .kgkkkkkkgk. .kkkggggkkk. .kkkgssgkkk. .kkkggggkkk. .kgkkkkkkgk. .kkkkkkkkkk.`),
  ticket: art(`
    ............ ............ kkkkkkkkkkkk koooookooook koyyyokoyyok .oooooooooo.
    .oyyyokoyyo. koooookooook koyyyoooyyok koooookooook kkkkkkkkkkkk ............`),
  trophy: art(`
    ..kkkkkkkk.. kkkywyyyokkk k.kywyyyok.k k.kywyyyok.k .kkyyyyyokk. ...kyyyok...
    ....kyok.... .....kk..... ....kyok.... ...kkkkkk... ..knnnnnnk.. ..kkkkkkkk..`),
  umbrella: art(`
    .....kk..... ...kkrrkk... .kkrrwwrrkk. krrrwwwwrrrk krrwwrrwwrrk kkrkkrrkkrkk
    .k..kkkk..k. .....nn..... .....nn..... .....nn..... .n...nn..... .nnnn.......`),
};
