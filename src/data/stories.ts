// 整幅插图的剧情，一共四段：第一章的结尾（从 ending.ts 拼过来，不抄第二遍）、第二章的开头、第 5 天打烊以后、结尾。
// 规矩和 ending.ts 一样：一句一页，每句不超过 24 个字（标点也算）；旁白没有名牌，字在中间。
// 插图的贴图名是 story_<文件名>，第二章的在 src/assets/later/ch2/story/
import type { MusicId } from '../systems/audio/types.ts';
import { GO_TO_PAVILION } from './ch2/map.ts';
import type { ChapterId } from './chapters.ts';
import { ENDING_1, type EndingLine } from './ending.ts';

export type StoryId = 'ending-5' | 'c2-open' | 'c2-note' | 'c2-end';

export interface ScriptLine {
  who: EndingLine['who'] | '船伯' | '阿舟';
  text: string;
}

export interface StoryPage {
  /** 这一页的插图（贴图名） */
  image: string;
  lines: ScriptLine[];
}

export interface StoryScript {
  /** 存档里记「看过了」也用这个名字 */
  id: StoryId;
  /** 放完回哪一章的地图 */
  chapter: ChapterId;
  /** 打完哪一天以后看（内部编号）；null：不是跟着哪一天的（第二章的开头，第一次进地图以前放） */
  afterDay: number | null;
  music: MusicId;
  pages: StoryPage[];
  /** 放完弹出来的「完」的纸签；null：不出纸签，直接淡出回地图 */
  card: {
    chapter: string;
    title: string;
    note: string;
    /** 「回到地图」旁边再放一个去下一章的按钮，写这几个字；还没有下一章就不写 */
    next?: string;
  } | null;
}

/**
 * 开头。外婆看见铃只说「它还在这儿呀」，不说是谁的，小满也没问：看过结尾再回来看，才知道她早认得。
 * 第 1 天的小对话（ch2/story.ts 的 6）接着这里说，跳过了这一段也看得懂
 */
const OPENING: StoryPage[] = [
  {
    // 早上有薄雾，石拱桥上：外婆走在前面，小满跟着，望着河这边的老茶亭
    image: 'story_c2_bridge',
    lines: [
      { who: '旁白', text: '庙会过了，桂花谢了，天也凉下来了。' },
      { who: '外婆', text: '说好的，带你过桥来看看老茶亭。' },
      { who: '小满', text: '从前来喝茶的人多吗？' },
      { who: '外婆', text: '多着呢！赶路的、撑船的，都来歇脚，不收钱。' },
      { who: '小满', text: '不收钱？那谁来烧茶呀？' },
      { who: '外婆', text: '街坊轮着来。轮到我家那天，就我一个人守炉子。' },
    ],
  },
  {
    // 茶亭里：外婆正把一只倒扣的板凳从桌上放下来，小满从茶柜里翻出小铜铃，捧在手心里看
    image: 'story_c2_bell',
    lines: [
      { who: '小满', text: '桌子板凳都还在！咦，茶柜里有只小铜铃。' },
      { who: '外婆', text: '哟，它还在这儿呀。' },
      { who: '外婆', text: '后来路修通了，坐船的人少了，茶亭就歇了。' },
      { who: '外婆', text: '今年赶集的船又开了，炉子也该生起来喽。' },
      { who: '小满', text: '那咱们把茶亭重新开起来吧！' },
    ],
  },
];

/** 第 5 天打烊以后。外婆心里已经有数了，只是不说；小满第 7 天才猜到 */
const NOTE: StoryPage[] = [
  {
    // 雾还没散尽：阿舟把空篮子搁在桌上，篮底一把老姜；小满拿着纸条；外婆在旁边，手边桌上是一钵明天的糖藕，笑得眯起了眼
    image: 'story_c2_note',
    lines: [
      { who: '阿舟', text: '小满姐，篮子带回来啦！咦，底下有把老姜？' },
      { who: '小满', text: '还有张纸条，写着「还是不够辣」。' },
      { who: '阿舟', text: '是爷爷塞的！他天天喝，天天这么念叨。' },
      { who: '外婆', text: '哈哈哈，还有人嫌姜茶不够辣！' },
      { who: '小满', text: '外婆，您笑什么呀？' },
      { who: '外婆', text: '想起我头一回煮姜茶，抓了一大把姜，辣得很！' },
      { who: '外婆', text: '这把姜明天全放进去，看他还嫌不嫌！' },
    ],
  },
];

/**
 * 结尾：两只铜铃。外婆先说「您」，认出来那一刻改口叫「你」，是故意的，别统一成一种。
 * 船伯付完钱先走了（他的告别话是「我去去就来」），所以旁白先说他又坐了回来
 */
const ENDING: StoryPage[] = [
  {
    // 夜里，茶亭里点着灯：船伯坐在桌边捧着碗，外婆提着泥炉上那只陶壶来续茶
    image: 'story_c2_refill',
    lines: [
      { who: '旁白', text: '客人都走了。船伯去船上转了一圈，又坐了回来。' },
      { who: '外婆', text: '来，给您续上。姜还是多放？' },
      { who: '船伯', text: '多放。我头一回喝，就是这个味道。' },
      { who: '外婆', text: '您头一回喝，是在哪儿呀？' },
    ],
  },
  {
    // 两个人认出来了：外婆一手按着胸口、一手向他摊开，笑开了；船伯抬头看着她，一只手按在腰上的铃上
    image: 'story_c2_know',
    lines: [
      { who: '船伯', text: '就在这儿。一个小丫头，抓了一大把姜！' },
      { who: '外婆', text: '哎哟，你就是那个喝完就跑的小船娃！' },
      { who: '船伯', text: '那碗茶钱，我还欠着呢。' },
      { who: '外婆', text: '那茶本来就不收钱，你倒塞给我一只铃！' },
    ],
  },
  {
    // 檐下，两只一样的铜铃并排挂着，后面是夜里的河和船灯
    image: 'story_c2_bells',
    lines: [
      { who: '旁白', text: '船伯解下腰上的铃，和檐下那只挂在了一起。' },
      { who: '小满', text: '一模一样！我猜对啦！' },
      { who: '船伯', text: '头一天划过来，我就瞧见它了。' },
      { who: '阿舟', text: '那您还老说走不开！' },
      { who: '船伯', text: '怕认错了人，叫你们笑话。' },
    ],
  },
  {
    // 栏杆边：外婆、船伯、小满望着满河的船灯和对岸的清风茶馆。
    // 一句接一句：看灯 → 外婆从前也在这儿看 → 看中了对岸的铺子 → 这些船要去哪儿 → 那儿缺热茶 → 坐船去
    image: 'story_c2_lights',
    lines: [
      { who: '外婆', text: '从前我一个人守炉子，也爱站在这儿看船灯。' },
      { who: '外婆', text: '对岸那间铺子当时还空着，我一眼就看中了。' },
      { who: '小满', text: '原来清风茶馆是这么来的！' },
      { who: '船伯', text: '这些船呀，腊月里都要去古镇赶年货庙会。' },
      { who: '船伯', text: '那儿人山人海，就缺一口热茶。你们来摆个茶摊吧！' },
      { who: '小满', text: '好呀！坐您的船去！' },
      { who: '船伯', text: '一言为定！姜可得带足喽！' },
    ],
  },
];

export const STORIES: Record<StoryId, StoryScript> = {
  'ending-5': {
    id: 'ending-5',
    chapter: 1,
    afterDay: ENDING_1.afterDay,
    music: 'title',
    pages: ENDING_1.pages,
    card: { chapter: ENDING_1.chapter, title: ENDING_1.title, note: ENDING_1.note, next: GO_TO_PAVILION },
  },
  'c2-open': { id: 'c2-open', chapter: 2, afterDay: null, music: 'title', pages: OPENING, card: null },
  'c2-note': { id: 'c2-note', chapter: 2, afterDay: 10, music: 'title', pages: NOTE, card: null },
  'c2-end': {
    id: 'c2-end',
    chapter: 2,
    afterDay: 13,
    music: 'lanterns',
    pages: ENDING,
    card: { chapter: '第二章', title: '河边茶亭', note: '第三章「古镇庙会」还在准备中' },
  },
};

/** 打完第 day 天（内部编号）以后有没有剧情 */
export const storyAfter = (day: number): StoryScript | null => Object.values(STORIES).find((s) => s.afterDay === day) ?? null;
