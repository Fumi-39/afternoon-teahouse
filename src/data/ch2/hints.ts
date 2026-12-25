// 第二章「河边茶亭」的提示（分工单第 6 节；规则见 docs/rules.md 第 12 节）。
// 规矩和第一章一样：一行，不超过 21 个字（妈妈的手机上一行放得下）。
import type { DayEvent } from '../../game/rules/types.ts';
import { HINTS } from '../lines.ts';

/** 第一次碰到时说一次（记进存档的 seen，编号都用 ch2- 开头） */
export const CH2_HINTS = {
  // 第 1 天头一位就点它：在哪个罐子、下一步做什么一起说
  smokedBean: '熏豆茶在右边这罐，放好了再点水壶冲水。',
  pot: '姜枣茶要煮：点一下陶壶，一壶三碗。',
  potReady: '煮好了！点一下陶壶，倒一碗到出餐台。',
  cut: '糖藕要现切：点一下案板，切一碟。',
  cutReady: '切好了！再点一下案板，端到出餐台。',
  /** 教学船：只有一块牌 */
  boatFirst: '船来买东西：拿起做好的，再点船牌。',
  boatTwo: '来了两条船，只能接一条，挑一块牌吧！',
  boatAccepted: '装了一样，就算接下这条船了。',
  boatEarly: '靠岸前装满，赏钱更多！',
  /** 一直等着的船（教学船）靠岸了，还没装满 */
  boatWaits: '这条船不急着走，慢慢装就好。',
  /** 会开走的船靠岸了，还没装满：说清楚牌上那条水线是干什么的 */
  boatDock: '靠岸了：牌上的线缩完，船就开走。',
  /** 一次点两份一样的（挑担大叔）。写「份」不写「碗」：他也点两杯熏豆茶 */
  twoSame: '大叔要两份一样的：先端一份，能稳住他。',
  /** 第一碟糖藕放到出餐台上 */
  lotusKeep: '糖藕本来就是凉吃的，放着也不怕。',
  more: '先不付钱：她吃完还要再来一杯茶。',
  boatPartial: '没装满也照价付钱，只是没有赏钱。',
  boatSkipped: '两条船都走了，没接也不要紧。',
  boatNotWanted: '这条船不要这个，看看牌上的图。',
  /** 空着手拿起了船牌 */
  cardHeld: '拿着船牌，点出餐台上的东西装船。',
  /** 第 5 天头一回挂出空着的牌（代替 boatTwo，不要两条都说）：那块牌还空着、还没接船才说；接了哪条都算会了 */
  fogCard: '雾里看不清：船近了喊出来，牌上才写。',
  /** 空着的牌头一回写出来：还没接船才说；往那块牌里装了第一样就算会了 */
  fogShown: '听清了，牌上写出来了！要接就往里装。',
  /** 画画姑娘续了茶（more 是她开始吃的时候说的）：她还在等这杯才说；给她端上了就算会了 */
  moreNow: '她又点了一杯茶：端上去，一起付钱。',
  /** 买了「阿舟看火」以后，他头一回自动续上。什么时候说都行，说过就算 */
  tendOn: '阿舟来看火：炉子空了他会续，你先点也行。',
  /** 他头一回去送篮子，蒸笼或者陶壶正好空着；他不在的时候自己点了哪个，就算会了 */
  tendAway: '阿舟去送篮子了：蒸笼、陶壶先自己点。',
  /** 船伯坐下、点了单：他还在等才说；给他端上了就算会了 */
  boatman: '最后一位是船伯：他不着急，慢慢煮。',

  // ---- 点得不对时的小提醒（不记存档，隔一会儿才会再说）----
  boatFull: '这条船已经装满啦。',
  boatCold: '凉了，船家不要：倒进小木桶，再做一份。',
  notReady: '这一样还没做好，等一等。',
  potBusy: '还在煮呢，小圆圈转满一圈就好了。',
  cutBusy: '还在切呢，小圆圈转满一圈就好了。',
  drinking: '正吃着呢，等再点了单，再端过去。',
  /** 拿着东西点了空着的牌，或者空着手去点它（load 的 foggy） */
  fogNotYet: '还没听清要什么：等船再近一点。',

  // ---- 每次都说（不记存档）----
  /** 客人都走光了，一直等着的船（轻松模式、教学船）只再等 graceMs（docs/rules.md 12.4）；牌上的水线这时候不缩，靠这句话说 */
  lastCall: '客人都走啦，船还等一会儿，快装满！',
  /** 同一件事，但是还有坐船来的客人没到（第 8 天的船伯）：不能说「客人都走啦」 */
  lastCallBoatman: '船还等一会儿，快装满吧！',
};

/**
 * 第一章的提示里，说到桂花糕、门口、罐子位置这些的，在茶亭里换一句（没写的照旧用第一章的）。
 * 都是同一件事的同一句话，所以键和 HINTS 一样
 */
const CH2_WORDS: Partial<typeof HINTS> = {
  red: '红茶在左边这个罐子里。',
  pickFirst: '先点一下做好的东西，再点客人。',
  bucketFirst: '先点一下要倒掉的东西，再点小木桶。',
  queue: '座位满了，客人先在檐下等，有空位就来坐。',
  queueWait: '檐下的客人还没坐下，点了单再端过去。',
  // 茶亭里只蒸定胜糕，直接叫名字
  steamFirst: '定胜糕要蒸：点一下蒸笼，放上一笼。',
  // 第一章 21 个字的几句，SE 上要分两行，会盖住茶亭里气泡的上沿：这里换成短一点的
  brewFullLeaves: '茶盘满了：先点水壶冲水，泡好再放过去。',
  // 只说客人、不说船：第 1 天快打烊才来船，前面就说「船」会看不懂
  counterFull: '出餐台满了：先拿在手上，再点客人。',
  partServed: '上了一样能多等会儿，上齐了才付钱。',
  coolIntro: '做好了趁热端：放久会凉，客人就不要了。',
  cooled: '凉了不能端给客人：点它，再点小木桶。',
  steamWarm: '蒸笼、陶壶里的一直热，放到出餐台才会凉。',
  honey: '要淋蜜的：先拿蜜罐，再点糖藕。',
  honeyHeld: '要淋蜜的：手上的糖藕，点蜜罐淋上。',
  honeyPot: '拿着蜜罐，点出餐台上的糖藕淋上。',
  honeyOnCounter: '糖藕先放到出餐台上，才能淋蜜。',
  honeyCakeOnly: '只有糖藕能淋蜜。',
  honeyAgain: '这碟已经淋过蜜了，可以端过去。',
};

/** 茶亭里用的整套话：第一章的，换掉上面那几句 */
export const PAVILION_WORDS: typeof HINTS = { ...HINTS, ...CH2_WORDS };

/**
 * 发生了这件事，就是玩家自己已经会了哪几条：不用再教，记成看过（docs/rules.md 12.9）。
 * 要看别的才知道算不算会了的（点两样的上齐了、倒掉的是不是凉了的……）在 hintQueue.ts 的 learnedFrom；
 * 后四天新加的几条都是这一种，什么算会了写在上面每一条的旁边。
 * 阿舟放的（steamStart、steamAddLayer、potStart 带 auto）不是玩家做的，不能算：查这张表以前要先挡掉
 */
export const LEARNED_BY: Partial<Record<DayEvent['type'], string[]>> = {
  steamStart: ['hint-steam-dingsheng'],
  steamAddLayer: ['hint-steamLayers'],
  steamToCounter: ['hint-steamReady'],
  toCounter: ['hint-place'],
  potStart: ['ch2-pot'],
  potToCounter: ['ch2-potReady'],
  // 试玩第 1 版的编号是 ch2-board（「糖藕不用等」）；规则变了换个编号，看过那一句的也再说一次
  boardStart: ['ch2-cut'],
  boardToCounter: ['ch2-cutReady'],
  drizzled: ['ch2-honey', 'ch2-potHeld'],
  boatLoaded: ['ch2-boatFirst'],
};
