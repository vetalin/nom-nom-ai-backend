export const filterString = (text: string): string => {
  // Удаляем эмодзи с помощью регулярного выражения
  const removeEmoji = text.replace(
    /[\u{1F300}-\u{1F9FF}]|[\u{1F600}-\u{1F64F}]|[\u{1F680}-\u{1F6FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F900}-\u{1F9FF}]|[\u{1F1E0}-\u{1F1FF}]/gu,
    '',
  );

  // Удаляем специальные символы, оставляем только буквы и цифры
  const removeSpecialChars = removeEmoji.replace(/[^a-zA-Zа-яА-Я0-9 ]/g, '');

  // Удаляем пробелы по краям и приводим к нижнему регистру
  return removeSpecialChars.trim().toLowerCase();
};
