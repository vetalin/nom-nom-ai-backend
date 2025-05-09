export const filterString = (text: string): string => {
  // Remove emojis using a regular expression
  const removeEmoji = text.replace(
    /[\u{1F300}-\u{1F9FF}]|[\u{1F600}-\u{1F64F}]|[\u{1F680}-\u{1F6FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F900}-\u{1F9FF}]|[\u{1F1E0}-\u{1F1FF}]/gu,
    '',
  );

  // Remove special characters, leaving only letters and numbers
  const removeSpecialChars = removeEmoji.replace(/[^a-zA-Z0-9 ]/g, '');

  // Trim whitespace and convert to lowercase
  return removeSpecialChars.trim().toLowerCase();
};
