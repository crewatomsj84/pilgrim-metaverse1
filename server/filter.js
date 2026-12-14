// 대화·이름 정리와 간단한 욕설 가리기.
// 목록은 시작점일 뿐입니다. 운영하면서 BAD_WORDS 에 단어를 더하거나 빼세요.

const BAD_WORDS = [
  '씨발', '시발', 'ㅅㅂ', 'ㅆㅂ', '씨빨', '씹', '좆', 'ㅈ같', '존나', '졸라',
  '개새끼', '개색기', '개새', '새끼', '병신', 'ㅂㅅ', '븅신', '미친놈', '미친년',
  '닥쳐', '꺼져', '엠창', '느금마', '니애미', '애미', '애비', '썅', '등신',
  'fuck', 'shit', 'bitch', 'asshole'
];

// 보이지 않는 문자, 제어 문자 제거
const INVISIBLE = /[\u0000-\u001f\u007f-\u009f­​-‏‪-‮⁠-⁯﻿]/g;

function clean(s, max) {
  return String(s == null ? '' : s).replace(INVISIBLE, '').replace(/\s+/g, ' ').trim().slice(0, max);
}

// 띄어쓰기·숫자·기호를 끼워 넣어 피해 가는 경우까지 잡도록, 비교할 때는 글자만 남깁니다.
function mask(text) {
  let out = text;
  const letters = [];
  for (let i = 0; i < text.length; i++) {
    if (/[\p{L}]/u.test(text[i])) letters.push(i);
  }
  const plain = letters.map(i => text[i]).join('').toLowerCase();
  for (const w of BAD_WORDS) {
    let from = 0, at;
    while ((at = plain.indexOf(w, from)) !== -1) {
      const chars = out.split('');
      for (let k = at; k < at + w.length; k++) chars[letters[k]] = '*';
      out = chars.join('');
      from = at + w.length;
    }
  }
  return out;
}

// 관리자·성직자를 사칭하는 이름은 '순례자'로 바꿉니다. 필요하면 단어를 더하세요.
const RESERVED = /관리자|운영자|운영진|관리인|admin|moderator|신부님|주교님|추기경|교황|claude|anthropic/i;
function safeName(s) {
  const n = mask(clean(s, 12));
  if (!n) return '';
  return RESERVED.test(n.replace(/[^\p{L}\p{N}]/gu, '')) ? '순례자' : n;
}

module.exports = { clean, mask, safeName };
