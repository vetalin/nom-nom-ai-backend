const invert = require('lodash.invert');

// letters shared between languages
const _firstLetters = {
  а: 'a',
  б: 'b',
  в: 'v',
  д: 'd',
  з: 'z',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  ь: '',
  г: 'g',
  и: 'i',
  ъ: '',
  ы: 'i',
  э: 'e',
};

// digraphs appearing in all positions
const _regularDigraphs = {
  ё: 'yo',
  ж: 'zh',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ю: 'yu',
  я: 'ya',
};

const _initialDigraphs = { е: 'ye' };
const _firstDigraphs = Object.assign({}, _regularDigraphs, _initialDigraphs);

const _nonFirstLetters = Object.assign({}, _firstLetters, { й: 'i', е: 'e' });

const _nonFirstDigraphs = Object.assign(_regularDigraphs, {});

const _reversedNonFirstDigraphs = Object.assign(invert(_nonFirstDigraphs));

const _firstAssociations = Object.assign(_firstLetters, _firstDigraphs);

const _nonFirstAssociations = Object.assign(
  _nonFirstLetters,
  _nonFirstDigraphs,
);

function transform(input, spaceReplacement) {
  if (!input) {
    return '';
  }

  // We must normalize string for transform all unicode chars to uniform form
  // https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/normalize
  const normalizedInput = input.normalize();

  let newStr = '';
  let isWordBoundary = false;

  for (let i = 0; i < normalizedInput.length; i++) {
    const isUpperCaseOrWhatever =
      normalizedInput[i] === normalizedInput[i].toUpperCase();
    let strLowerCase = normalizedInput[i].toLowerCase();

    if (strLowerCase === ' ') {
      newStr += spaceReplacement ? spaceReplacement : ' ';
      isWordBoundary = true;
      continue;
    }

    let newLetter;

    if (i === 0 || isWordBoundary) {
      newLetter = _firstAssociations[strLowerCase];
      isWordBoundary = false;
    } else {
      newLetter = _nonFirstAssociations[strLowerCase];
    }

    if ('undefined' === typeof newLetter) {
      newStr += isUpperCaseOrWhatever
        ? strLowerCase.toUpperCase()
        : strLowerCase;
    } else if (isUpperCaseOrWhatever) {
      // handle multi-symbol letters
      newLetter.length > 1
        ? (newStr += newLetter[0].toUpperCase() + newLetter.slice(1))
        : (newStr += newLetter.toUpperCase());
    } else {
      newStr += newLetter;
    }
  }
  return newStr;
}

/**
 * Преобразует русский текст в латиницу
 * @param text Исходный текст на русском
 * @returns Транслитерированный текст
 */
export function transliterateText(text: string): string {
  return transform(text, '_').toLowerCase();
}
