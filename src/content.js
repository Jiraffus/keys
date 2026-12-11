export const languages = {
  ru: {
    name: 'Русский',
    lessons: [
      ['Домашние клавиши', 'Поставь указательные пальцы на А и О. После нажатия возвращайся на эти клавиши.', 'фа ол аф ло фало ола фал лоф ало оло фафа лоло'],
      ['Средний ряд', 'Держи пальцы над ФЫВА и ОЛДЖ. Пробел нажимай большим пальцем.', 'ыва олд ждл вап рол два дал вал валы подвал повар воды'],
      ['Клавиши сверху', 'Поднимай только нужный палец, а затем возвращай его в средний ряд.', 'ке нг шщ зх уют йцу печка ветер огни лес вода берег'],
      ['Клавиши снизу', 'После движения вниз возвращай палец на домашнюю клавишу.', 'яч см ит ьб юя мяч чай тишь письмо жизнь луч мышь'],
      ['Все ряды', 'Сохраняй ровный темп при переходах между рядами.', 'река волна воздух окно книга маяк звезда туман путь облако'],
      ['Заглавные и знаки', 'Для заглавной буквы нажимай Shift рукой, свободной от набора этой буквы.', 'На улице тихо. Шёл дождь, потом вышло солнце. Ты видел радугу? Да!'],
      ['Цифры и время', 'Дотягивайся до цифры нужным пальцем и возвращай его в средний ряд.', 'В 8:15 сел поезд № 4. Через 30 минут он прошёл 27 км. Билет стоил 590 рублей.'],
    ],
    texts: [
      'Маяк зажёгся, когда над морем сгустился туман. От причала донёсся плеск воды, и лодка медленно вышла из бухты.',
      'В старой мастерской пахло липой и воском. На полке стояли три незаконченные фигурки, а у окна сохла деревянная птица.',
      'Поезд остановился на пустой станции. За стеклом мелькнула лиса, но никто из пассажиров, кроме девочки у окна, её не заметил.',
      'Вчера я нашёл в книге засушенный лист. Он пролежал там столько лет, что свет от лампы просвечивал сквозь его жилки.',
      'К вечеру ветер стих. В лужах отражались фонари, и казалось, что весь переулок усеян маленькими окнами.',
      'Возьми с собой чай, блокнот и тёплый свитер. На вершине мы встретим рассвет и решим, куда идти дальше.',
      'Ночью снег засыпал ступени, крыши и велосипеды у подъезда. Утром первым по двору прошёл соседский кот.',
      'В 7:30 у пекарни уже стояла очередь. Через минуту дверь открылась, и на улицу потянуло тёплым хлебом.',
    ],
    words: 'ветер море путь берег стекло огонь память небо тихо река луна вода книга дом окно звезда город сад рука свет слово тёплый время остров ночь музыка полёт горы ритм поезд ручей голос шаг дождь лес снег мята нить вечер'.split(' '),
  },
  en: {
    name: 'English',
    lessons: [
      ['Домашние клавиши', 'Поставь указательные пальцы на F и J. После нажатия возвращайся на эти клавиши.', 'fj jf ff jj fjf jfj ffj jjf fjj jff ffjj jjff'],
      ['Средний ряд', 'Держи пальцы над ASDF и JKL;. Пробел нажимай большим пальцем.', 'as df jk l; sad dad ask fall flask salad dash glad half'],
      ['Клавиши сверху', 'Поднимай только нужный палец, а затем возвращай его в средний ряд.', 'qw er ty ui op top tree power water quiet paper quite'],
      ['Клавиши снизу', 'После движения вниз возвращай палец на домашнюю клавишу.', 'zx cv bn nm van cab mix box calm zoom civic cabin'],
      ['Все ряды', 'Сохраняй ровный темп при переходах между рядами.', 'forest stream bridge bright winter mountain picture notebook window'],
      ['Заглавные и знаки', 'Для заглавной буквы нажимай Shift рукой, свободной от набора этой буквы.', 'Open the door, please. Is it still raining? No, the sun is out!'],
      ['Цифры и время', 'Дотягивайся до цифры нужным пальцем и возвращай его в средний ряд.', 'At 8:15, train 4 left the station. It ran 27 miles in 30 minutes. We arrived at 8:45.'],
    ],
    texts: [
      'The lighthouse came on as fog rolled over the bay. A silver boat slipped past the pier, barely making a ripple.',
      'The old workshop smelled of wood and wax. Three unfinished figures stood on the shelf, and a wooden bird dried by the window.',
      'Our train stopped at a quiet station. A fox crossed the platform, but only the girl beside the window saw it.',
      'I found a pressed leaf inside a book yesterday. It had been there so long that light passed through its tiny veins.',
      'The wind dropped after sunset. Streetlights shone in the puddles, turning the alley into a row of little windows.',
      'Bring tea, a notebook, and a warm sweater. We can watch the sunrise from the summit and choose a trail from there.',
      'Snow covered the stairs, the rooftops, and the bikes in the yard. In the morning, a cat left the first tracks.',
      'By 7:30, a small crowd had gathered outside the bakery. When the door opened, the smell of warm bread drifted down the street.',
    ],
    words: 'wind sea path shore glass fire memory sky quiet river moon water book home window star city garden hand light word warm time island night music flight hill rhythm train stream voice step rain forest snow mint thread evening'.split(' '),
  },
};

export function randomWords(pool, count) {
  const words = [];
  while (words.length < count) {
    const word = pool[Math.floor(Math.random() * pool.length)];
    if (word !== words.at(-1)) words.push(word);
  }
  return words.join(' ');
}
