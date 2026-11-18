/** 🗣️ Sentences about tasks and goals. */
/** A name that starts with an action word: "Give and note …", "Call the bank", "Run a marathon". */
const ACTION_WORDS = new Set('add apply arrange ask attend book build buy call cancel change check choose clean clear close collect complete contact cook create decide deliver design do draft email explore file fill finish fix follow get give go help hire install learn list make meet message move note order organise organize pack paint pay pick plan practise practice prepare print read record register remind renew repair replace reply research return review run save schedule sell send set share sign sort start study submit take talk teach test track transfer try update upload visit wash watch write'.split(' '));
export const startsWithAction = (name: string) => ACTION_WORDS.has(String(name || '').trim().split(/[\s,.:;!?-]+/)[0].toLowerCase());

