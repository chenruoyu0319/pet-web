export type ClassicAppearance = 'violet-adult' | 'blue-adult' | 'violet-egg' | 'blue-egg' | 'violet-young' | 'blue-young'
export type ClassicPose = 'stand' | 'happy' | 'upset' | 'sad' | 'sleep' | 'dead'
export const hatchCompleteTrace = 'qqpet:hatch-complete'
export type FaceAction = 'poke-head' | 'poke-eyes' | 'poke-mouth' | 'poke-belly' | 'poke-foot'
  | 'poke-left-wing' | 'poke-right-wing' | 'poke-right-eye' | 'poke-right-foot'
export type ClassicAction = 'eat' | 'clean' | 'play' | 'play-two' | 'play-three'
  | 'first' | 'greet' | 'hungry' | 'dirty' | 'poor' | 'sick' | 'cure' | 'revival'
  | 'enter' | 'exit' | 'level-up' | 'grow' | 'dying' | 'lie-down' | 'get-up' | FaceAction
type Clip = ClassicPose | ClassicAction
type AdultMood = 'happy' | 'upset' | 'sad'
type Variant = `${AdultMood}-${'play' | 'play-two' | 'play-three' | 'greet' | FaceAction}`
type ClipData = readonly [path: string, frames: number, fps?: number]
type Clips = Partial<Record<Clip | Variant, ClipData>>
type AltClips = Partial<Record<ClassicAction | Variant, readonly ClipData[]>>

function faceClips(directory: string, head: number, mouth: number, third: readonly [FaceAction, string, number], mood?: AdultMood): Clips {
  const prefix = mood ? mood + '-' : ''
  return {
    [prefix + 'poke-head']: [directory + 'interact/H1.swf', head],
    [prefix + 'poke-mouth']: [directory + 'interact/M1.swf', mouth],
    [prefix + third[0]]: [directory + 'interact/' + third[1] + '.swf', third[2]],
  }
}

function adultFace(blue: boolean): Clips {
  return {
    ...faceClips('peaceful/', 66, 26, ['poke-eyes', 'LE1', 56]),
    ...faceClips('happy/', blue ? 28 : 40, 40, ['poke-eyes', 'LE1', 37], 'happy'),
    ...faceClips('upset/', 73, 70, ['poke-belly', 'BE1', 65], 'upset'),
    ...faceClips('sad/', 94, 116, ['poke-eyes', 'E1', 64], 'sad'),
  }
}

type FacePoint = readonly [action: FaceAction, label: string, x: number, y: number]
export function facePoints(look: ClassicAppearance, pose: ClassicPose): readonly FacePoint[] {
  if (look.endsWith('-egg')) return [
    ['poke-head', '摸摸头', 46, 41], ['poke-eyes', '点点眼睛', 46, 54], ['poke-mouth', '碰碰嘴巴', 46, 65],
  ]
  if (look.endsWith('-young')) return [
    ['poke-head', '摸摸头', 47, 46], ['poke-eyes', '点点眼睛', 42, 56.5], ['poke-mouth', '碰碰嘴巴', 46, 63],
    ['poke-foot', '碰碰脚', 30, 85],
    ['poke-left-wing', '摸摸左翅', 23, 74], ['poke-right-wing', '摸摸右翅', 69, 74],
    ['poke-right-eye', '点点右眼', 51, 56.5], ['poke-right-foot', '碰碰右脚', 53, 85],
  ]
  if (pose === 'upset') return [
    ['poke-head', '摸摸头', 50, 51], ['poke-mouth', '碰碰嘴巴', 48, 72], ['poke-belly', '挠挠肚子', 45, 81],
    ['poke-foot', '碰碰脚', 32, 82],
    ['poke-right-wing', '摸摸右翅', 54, 80],
  ]
  if (pose === 'sad') return [
    ['poke-head', '摸摸头', 43, 63], ['poke-eyes', '点点眼睛', 42, 77], ['poke-mouth', '碰碰嘴巴', 43, 85],
    ['poke-foot', '碰碰脚', 25, 75],
    ['poke-left-wing', '摸摸左翅', 31, 84], ['poke-right-foot', '碰碰右脚', 67, 79],
  ]
  return [
    ['poke-head', '摸摸头', 50, 45], ['poke-eyes', '点点眼睛', 43, 55], ['poke-mouth', '碰碰嘴巴', 48, 63],
    ['poke-foot', '碰碰脚', 35, 85],
    ['poke-left-wing', '摸摸左翅', 22, 74], ['poke-right-wing', '摸摸右翅', 73, 73],
    ['poke-right-foot', '碰碰右脚', 59, 85], ['poke-belly', '挠挠肚子', 50, 78],
    ...(pose === 'stand' ? [['poke-right-eye', '点点右眼', 54, 55] as const] : []),
  ]
}

function early(stage: 'Egg' | 'Kid', play: number, greet: number): Clips {
  return {
    stand: ['Stand.swf', 101],
    eat: ['Eat1.swf', stage === 'Egg' ? 172 : 193],
    clean: ['Clean.swf', stage === 'Egg' ? 265 : 241],
    play: ['play/P1.swf', play],
    'play-two': ['play/P2.swf', stage === 'Egg' ? 309 : 194],
    greet: [stage === 'Egg' ? 'Speak1.swf' : 'Speak.swf', greet],
  }
}

function roomClips(stage: 'Egg' | 'Kid' | 'Adult', levelUp: number, dying: number, grow?: number): Clips {
  return {
    enter: ['Enter1.swf', stage === 'Adult' ? 108 : stage === 'Kid' ? 103 : 109],
    'level-up': ['LevUp.swf', levelUp],
    dying: ['Dying.swf', dying],
    dead: ['Die.swf', stage === 'Egg' ? 49 : 1],
    ...(grow ? { grow: ['First.swf', grow] as const } : {}),
  }
}

const adultPoses: Clips = {
  stand: ['peaceful/Stand.swf', 1],
  sleep: ['prostrate/Stand.swf', 1],
  greet: ['peaceful/Speak.swf', 44],
  eat: ['Eat2.swf', 120],
  play: ['peaceful/play/P1.swf', 97],
  'play-two': ['peaceful/play/P2.swf', 47],
  sick: ['Sick1.swf', 121],
  cure: ['Cure1.swf', 118],
  revival: ['Revival.swf', 130],
}

function adultMood(mood: AdultMood, speak: number, play: readonly [number, number, number]): Clips {
  // The two shorter upset clips use 10 fps in both source asset sets.
  const fps = mood === 'upset' ? 10 : 12
  return {
    [mood]: [`${mood}/Stand.swf`, 1],
    [`${mood}-greet`]: [`${mood}/Speak.swf`, speak],
    [`${mood}-play`]: [`${mood}/play/P1.swf`, play[0], fps],
    [`${mood}-play-two`]: [`${mood}/play/P2.swf`, play[1]],
    [`${mood}-play-three`]: [`${mood}/play/P3.swf`, play[2], fps],
  }
}

const adultUpset = adultMood('upset', 40, [51, 128, 108])

const looks: Record<ClassicAppearance, { root: string; clips: Clips }> = {
  'violet-adult': { root: 'MM/Adult', clips: {
    ...adultFace(false),
    ...adultPoses, ...roomClips('Adult', 83, 84, 102), ...adultUpset, ...adultMood('happy', 52, [180, 186, 213]), ...adultMood('sad', 58, [85, 102, 227]),
    clean: ['Clean1.swf', 238], 'play-three': ['peaceful/play/P3.swf', 171],
  } },
  'blue-adult': { root: 'GG/Adult', clips: {
    ...adultFace(true),
    'lie-down': ['Etoj.swf', 24], 'get-up': ['Jtoc.swf', 25],
    poor: ['ActionNew/10200003/main/lead/poor20110826.swf', 221],
    ...adultPoses, ...roomClips('Adult', 83, 84, 94), ...adultUpset, ...adultMood('happy', 52, [283, 300, 153]), ...adultMood('sad', 58, [82, 57, 81]),
    clean: ['Clean1.swf', 169], 'play-three': ['peaceful/play/P3.swf', 155],
  } },
  'violet-egg': { root: 'MM/Egg', clips: {
    ...faceClips('', 121, 119, ['poke-eyes', 'E1', 119]),
    ...early('Egg', 246, 106), ...roomClips('Egg', 42, 115), first: ['First.swf', 999], 'play-three': ['play/P4.swf', 231], sick: ['Sick.swf', 705], cure: ['Cure.swf', 158], revival: ['Revival.swf', 187],
  } },
  'blue-egg': { root: 'GG/Egg', clips: {
    ...faceClips('', 121, 119, ['poke-eyes', 'E1', 118]),
    ...early('Egg', 320, 106), ...roomClips('Egg', 42, 115), first: ['First.swf', 976], 'play-three': ['play/P3.swf', 231], sick: ['Sick.swf', 162], cure: ['Cure.swf', 170], revival: ['Revival.swf', 187],
  } },
  'violet-young': { root: 'MM/Kid', clips: {
    ...faceClips('', 29, 131, ['poke-eyes', 'LE1', 129]),
    ...early('Kid', 193, 61), ...roomClips('Kid', 69, 106, 120), 'play-three': ['play/P3.swf', 215], hungry: ['Hungry.swf', 122], dirty: ['Dirty.swf', 135],
    sick: ['Sick.swf', 101], cure: ['Cure.swf', 126], revival: ['Revival.swf', 159],
  } },
  'blue-young': { root: 'GG/Kid', clips: {
    ...faceClips('', 29, 131, ['poke-eyes', 'LE1', 134]),
    ...early('Kid', 193, 66), ...roomClips('Kid', 79, 118, 120), 'play-three': ['play/P3.swf', 215], dirty: ['Dirty.swf', 135],
    sick: ['Sick.swf', 79], cure: ['Cure.swf', 128], revival: ['Revival.swf', 149],
  } },
}

function clipName(look: ClassicAppearance, clip: string) {
  return (look === 'violet-adult' ? clip : look + '-' + clip) + '.swf'
}

const exitFrames: Record<ClassicAppearance, readonly number[]> = {
  'blue-egg': [124, 110, 96], 'violet-egg': [132, 110, 96],
  'blue-young': [108, 128, 95], 'violet-young': [108, 128, 95],
  'blue-adult': [91, 91, 108, 87], 'violet-adult': [99, 91, 108, 87],
}

// These variants are within the reference router's range for each age and mood.
const eggAlt = (blue: boolean): AltClips => ({
  enter: [['Enter2.swf', 103]], eat: [['Eat2.swf', 235, 13]],
  play: [[`play/${blue ? 'P4' : 'P3'}.swf`, 347]], 'play-two': [['play/P5.swf', blue ? 246 : 320]],
  'poke-head': [['interact/H2.swf', 118]], 'poke-eyes': [['interact/E2.swf', 115]], 'poke-mouth': [['interact/M2.swf', 90]],
})

const youngAlt = (blue: boolean): AltClips => ({
  enter: [['Enter2.swf', 82], ['Enter3.swf', 158]],
  play: [['play/P4.swf', 179]], 'play-two': [['play/P5.swf', 318]],
  ...(blue ? { 'poke-head': [['interact/H2.swf', 208]] as const } : {}),
  'poke-eyes': [['interact/LE2.swf', 55]], 'poke-mouth': [['interact/M2.swf', blue ? 88 : 89]],
  'poke-foot': [['interact/LF2.swf', 21]],
  'poke-left-wing': [['interact/LH2.swf', 94], ['interact/LH3.swf', 21]],
  'poke-right-wing': [['interact/RH2.swf', 94], ['interact/RH3.swf', 21]],
  'poke-right-eye': [['interact/RE1.swf', blue ? 130 : 131], ['interact/RE2.swf', 55]],
  'poke-right-foot': [['interact/RF2.swf', 21]],
})

const adultAlt = (blue: boolean): AltClips => ({
  enter: [['Enter2.swf', 188], ['Enter3.swf', 137]], eat: [['Eat1.swf', 146]],
  clean: [['Clean2.swf', blue ? 197 : 214]], sick: [['Sick2.swf', 126]], cure: [['Cure2.swf', 145]],
  play: [['peaceful/play/P4.swf', blue ? 300 : 218]], 'play-two': [['peaceful/play/P5.swf', blue ? 218 : 236]],
  'happy-play': [['happy/play/P4.swf', blue ? 213 : 201]], 'happy-play-two': [['happy/play/P5.swf', blue ? 149 : 154]],
  'upset-play': [['upset/play/P4.swf', blue ? 165 : 166]], 'upset-play-two': [['upset/play/P5.swf', 147]],
  'sad-play': [['sad/play/P4.swf', blue ? 39 : 252]], 'sad-play-two': [['sad/play/P5.swf', blue ? 85 : 242]],
  'poke-head': [['peaceful/interact/H2.swf', 89]], 'poke-mouth': [['peaceful/interact/M2.swf', 47]],
  'poke-eyes': [['peaceful/interact/LE2.swf', 100]],
  'happy-poke-head': [['happy/interact/H2.swf', blue ? 40 : 28]], 'happy-poke-mouth': [['happy/interact/M2.swf', blue ? 29 : 60]],
  'upset-poke-head': [['upset/interact/H2.swf', blue ? 52 : 51, 10]], 'upset-poke-mouth': [['upset/interact/M2.swf', 80]],
  'upset-poke-belly': [['upset/interact/BE2.swf', 57]],
  'sad-poke-head': [['sad/interact/H2.swf', 100]], 'sad-poke-mouth': [['sad/interact/M2.swf', 87]],
  'sad-poke-eyes': [['sad/interact/E2.swf', blue ? 149 : 147]],
  'poke-foot': [['peaceful/interact/LF1.swf', blue ? 90 : 94], ['peaceful/interact/LF2.swf', 70]],
  'happy-poke-foot': [['happy/interact/LF1.swf', blue ? 48 : 62], ['happy/interact/LF2.swf', blue ? 47 : 61]],
  'upset-poke-foot': [['upset/interact/LF1.swf', 181], ['upset/interact/LF2.swf', 76]],
  'sad-poke-foot': [['sad/interact/LF1.swf', 30], ['sad/interact/LF2.swf', 67]],
  'poke-left-wing': [['peaceful/interact/LH1.swf', 51], ['peaceful/interact/LH2.swf', 89]],
  'poke-right-wing': [['peaceful/interact/RH1.swf', 69], ['peaceful/interact/RH2.swf', 78]],
  'poke-right-eye': [['peaceful/interact/RE1.swf', 39], ['peaceful/interact/RE2.swf', 39]],
  'poke-right-foot': blue ? [['peaceful/interact/RF1.swf', 76], ['peaceful/interact/RF2.swf', 110]] : [['peaceful/interact/RF1.swf', 76]],
  'poke-belly': [['peaceful/interact/BE1.swf', 58], ['peaceful/interact/BE2.swf', 35]],
  'happy-poke-left-wing': [['happy/interact/LH1.swf', blue ? 67 : 58], ['happy/interact/LH2.swf', 69]],
  'happy-poke-right-wing': [['happy/interact/RH1.swf', blue ? 53 : 47], ['happy/interact/RH2.swf', blue ? 62 : 57]],
  'happy-poke-right-foot': [['happy/interact/RF1.swf', 35], ['happy/interact/RF2.swf', 37]],
  'happy-poke-belly': [['happy/interact/BE1.swf', 35], ['happy/interact/BE2.swf', blue ? 48 : 46]],
  'upset-poke-right-wing': [['upset/interact/RH1.swf', 61]],
  'sad-poke-left-wing': [['sad/interact/LH1.swf', 81]],
  'sad-poke-right-foot': [['sad/interact/RF1.swf', 125], ['sad/interact/RF2.swf', 40]],
})

const alternate: Record<ClassicAppearance, AltClips> = {
  'blue-egg': eggAlt(true), 'violet-egg': eggAlt(false),
  'blue-young': youngAlt(true), 'violet-young': youngAlt(false),
  'blue-adult': { ...adultAlt(true), poor: [['ActionNew/10200004/main/lead/poor20110826.swf', 221]] },
  'violet-adult': adultAlt(false),
}

export function classicClip(look: ClassicAppearance, clip: Clip, pose: ClassicPose = 'stand') {
  return classicClipChoices(look, clip, pose)[0]!
}

export function classicClipChoices(look: ClassicAppearance, clip: Clip, pose: ClassicPose = 'stand') {
  if (clip === 'exit') return exitFrames[look].map((frames, index) => ({
    filename: clipName(look, `exit-${index + 1}`), duration: frames * 1000 / 12,
  }))
  const { clips } = looks[look]
  const action = !clips[clip] && (clip === 'hungry' || clip === 'dirty' || clip === 'poor') ? 'greet' : clip
  const variant = `${pose}-${action}` as Variant
  const options = alternate[look]
  const actual = clips[variant] || options[variant] ? variant : action
  const extras = (options[actual as keyof AltClips] ?? []).map(([, frames, fps = 12], index) => ({
    filename: clipName(look, `${actual}-alt-${index + 1}`), duration: frames * 1000 / fps,
  }))
  const primary = clips[actual] ?? (extras.length ? undefined : clips.stand)
  if (!primary) return extras
  const [, frames, fps = 12] = primary
  return [{ filename: clipName(look, clips[actual] ? actual : 'stand'), duration: frames * 1000 / fps }, ...extras]
}

export const classicFiles = (Object.keys(looks) as ClassicAppearance[]).flatMap(look => {
  const { root, clips } = looks[look]
  const source = (path: string) => path.startsWith('ActionNew/') ? `assets/${path}` : `assets/Action/${root}/${path}`
  return [
    ...exitFrames[look].map((_, index) => [clipName(look, `exit-${index + 1}`), source(`Exit${index + 1}.swf`)] as const),
    ...Object.entries(clips).map(([clip, [path]]) => [clipName(look, clip), source(path)] as const),
    ...Object.entries(alternate[look]).flatMap(([clip, options]) => options.map(([path], index) => [
      clipName(look, `${clip}-alt-${index + 1}`), source(path),
    ] as const)),
  ]
})

export function portraitFile(look: ClassicAppearance) {
  return 'portrait-' + look + '.png'
}

export const portraitFiles = (Object.keys(looks) as ClassicAppearance[]).map(look => [
  portraitFile(look), 'assets/img_res/skin/' + looks[look].root + '.png',
] as const)

export const levelBadgeFiles = Array.from({ length: 8 }, (_, index) => `dengji${index || ''}.png`)

export function levelBadges(level: number) {
  let groups = Math.floor(level / 5)
  const icons: string[] = []
  for (let index = levelBadgeFiles.length - 1; index > 0; index--) {
    const units = 2 ** index
    while (groups >= units) {
      icons.push(levelBadgeFiles[index]!)
      groups -= units
    }
  }
  return [...icons, ...Array<string>(groups + 1).fill(levelBadgeFiles[0]!)]
}
