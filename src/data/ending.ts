// 每一章结尾的剧情：几张整幅插图，每张配几句对话（一句一页，点一下翻页），最后是「第 N 章 …… 完」的纸签。
// 规矩：每句不超过 24 个字（标点也算）；说话的人只有小满、外婆，或者旁白（没有名牌，字在中间）。
// 插图的贴图名是 story_<文件名>（src/assets/later/story/，见 src/game/images.ts）

export interface EndingLine {
  who: '小满' | '外婆' | '旁白';
  text: string;
}

export interface EndingPage {
  /** 这一页的插图（贴图名） */
  image: string;
  lines: EndingLine[];
}

export interface Ending {
  /** 打完第几天以后看（结算单上「看结尾」） */
  afterDay: number;
  /** 纸签上写的：第几章、叫什么 */
  chapter: string;
  title: string;
  /** 纸签下面的一行小字 */
  note: string;
  pages: EndingPage[];
}

// 第一章「老街小茶馆」的结尾（第 5 天「庙会前夜」打烊以后）：外婆第一次出场，小满第一次给外婆泡茶；
// 最后外婆说起河边的老茶亭，给第二章「河边茶亭」留个引子。
// 三位帮手各写一稿（传承、街景、一杯茶），评委选了「一杯茶」，小克嫁接了另外两稿的点子（AGENT_LOG.md，2026-12-21）。
// 接前四天：「这些都是您教我做的」（小笼包是外婆教的、桂花蜜是外婆做的，第 2、3 天）、
// 奶奶夸「不输你外婆」（奶奶的气泡）、奶奶「头一个来」（第 1 天）。
// 小满对外婆说「街坊奶奶」：外婆第一次出场，只说「奶奶」可能被当成小满自己的奶奶（v0.4.0 复查时提的）。
// Fumi 2026-12-21 看过 v0.4.0 改了四句：「您先歇着」（原来是「您的壶先歇着」）、「这些都是您教我做的」、
// 「怎么样？」（去掉后半句）、「不像你小时候那么急了」（加「你」）
export const ENDING_1: Ending = {
  afterDay: 5,
  chapter: '第一章',
  title: '老街小茶馆',
  note: '第二章「河边茶亭」还在准备中',
  pages: [
    {
      // 傍晚，茶馆门口：外婆捧着紫砂壶站在台阶上，小满从门里探出身来迎她
      image: 'story_c1_door',
      lines: [
        { who: '旁白', text: '庙会前夜，最后一桌客人走了，街上的灯笼都亮了。' },
        { who: '外婆', text: '听说搭台的小哥们好些都点了三样，忙坏了吧？' },
        { who: '小满', text: '外婆！您先歇着，今天换我给您泡茶。' },
      ],
    },
    {
      // 店里，打烊以后：外婆端着小满泡的绿茶在喝，小满提着水壶期待地看着（v0.4.1 重画，原来那张小满显老）
      image: 'story_c1_sip',
      lines: [
        { who: '小满', text: '这些都是您教我做的。' },
        { who: '旁白', text: '外婆端起杯子，慢慢喝了一口。' },
        { who: '小满', text: '怎么样？' },
      ],
    },
    {
      // 外婆喝了一口，闭着眼笑；小满松了一口气，笑开了
      image: 'story_c1_smile',
      lines: [
        { who: '外婆', text: '水温刚好，倒得也稳，不像你小时候那么急了。' },
        { who: '外婆', text: '嗯……是咱们清风茶馆的味道。' },
        { who: '小满', text: '街坊奶奶天天来，还总夸我手艺不输您呢。' },
        { who: '外婆', text: '我开店那天，头一个来的也是她。' },
      ],
    },
    {
      // 夜里，茶馆门前平平的石板街上、石栏杆边：外婆指着河湾那头没点灯的老茶亭（v0.4.1 重画，原来是下到水里的石阶）
      image: 'story_c1_pavilion',
      lines: [
        { who: '外婆', text: '看见河湾那头的老茶亭没有？' },
        { who: '外婆', text: '我头一回给人泡茶，就是在那儿。' },
        { who: '小满', text: '河边的老茶亭？现在还有人吗？' },
        { who: '外婆', text: '空了好些年喽。等庙会过了，带你去看看。' },
        { who: '小满', text: '一言为定！' },
        { who: '旁白', text: '河那一头，老茶亭静静地等在夜色里。' },
      ],
    },
  ],
};

/** 打完这一天以后有结尾剧情吗 */
export const ENDING_AFTER_DAY: Record<number, Ending> = { [ENDING_1.afterDay]: ENDING_1 };

/** 存档里记「看过了」用的名字 */
export const endingSeenId = (e: Ending): string => `ending-${e.afterDay}`;
