/**
 * Pure helpers for dividing a long narration into independently produced video parts.
 * Sentence boundaries are preserved so a series part never ends halfway through a sentence.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.NEOVIDAIVideoSeries = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function splitIntoSentences(script) {
    const source = String(script || '').trim();
    if (!source) return [];
    const matches = source.match(/[^.!?]+(?:[.!?]+["')\]]*|$)/g) || [];
    return matches.map((sentence) => sentence.trim()).filter(Boolean);
  }

  function countWords(value) {
    return String(value || '').trim().split(/\s+/).filter(Boolean).length;
  }

  function splitNarrationIntoParts(script, requestedPartCount) {
    const sentences = splitIntoSentences(script);
    if (!sentences.length) {
      return { parts: [], requestedPartCount: Number(requestedPartCount) || 1, actualPartCount: 0, warning: 'Add a narration transcript before splitting the series.' };
    }

    const requested = Math.max(1, Math.min(20, Math.floor(Number(requestedPartCount) || 1)));
    const actual = Math.min(requested, sentences.length);
    const totalWords = sentences.reduce((sum, sentence) => sum + countWords(sentence), 0);
    const parts = [];
    let sentenceOffset = 0;
    let wordOffset = 0;

    for (let partIndex = 0; partIndex < actual; partIndex += 1) {
      const remainingSentences = sentences.length - sentenceOffset;
      const remainingParts = actual - partIndex;
      const targetWords = (totalWords - wordOffset) / remainingParts;
      const maxSentences = remainingSentences - (remainingParts - 1);
      let bestCount = 1;
      let bestDistance = Infinity;
      let wordsInCandidate = 0;

      for (let count = 1; count <= maxSentences; count += 1) {
        wordsInCandidate += countWords(sentences[sentenceOffset + count - 1]);
        const distance = Math.abs(wordsInCandidate - targetWords);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestCount = count;
        } else if (wordsInCandidate > targetWords) {
          break;
        }
      }

      const selected = sentences.slice(sentenceOffset, sentenceOffset + bestCount);
      const narration = selected.join(' ');
      const wordCount = countWords(narration);
      parts.push({
        index: partIndex + 1,
        title: 'Part ' + (partIndex + 1),
        narration,
        wordCount,
        sentenceStart: sentenceOffset,
        sentenceEnd: sentenceOffset + bestCount,
        estimatedDurationSeconds: Math.round(wordCount / 2.3)
      });
      sentenceOffset += bestCount;
      wordOffset += wordCount;
    }

    return {
      parts,
      requestedPartCount: requested,
      actualPartCount: parts.length,
      totalWords,
      warning: actual < requested
        ? 'The transcript has only ' + sentences.length + ' complete sentences, so it was split into ' + actual + ' parts to avoid cutting a sentence in half.'
        : ''
    };
  }

  function distributeScenesAcrossParts(scenes, parts) {
    const sourceScenes = Array.isArray(scenes) ? scenes : [];
    const sourceParts = Array.isArray(parts) ? parts : [];
    if (!sourceParts.length) return [];
    const totalWords = sourceParts.reduce((sum, part) => sum + Math.max(0, Number(part.wordCount) || 0), 0);
    let sceneOffset = 0;
    let assignedWords = 0;

    return sourceParts.map((part, index) => {
      const isLast = index === sourceParts.length - 1;
      const targetWords = isLast ? Infinity : totalWords * ((assignedWords + part.wordCount) / Math.max(1, totalWords));
      const remainingParts = sourceParts.length - index - 1;
      const maxScenes = Math.max(0, sourceScenes.length - sceneOffset - remainingParts);
      let end = sceneOffset;
      let words = 0;
      while (end < sourceScenes.length && end - sceneOffset < maxScenes) {
        words += countWords(sourceScenes[end]?.narration);
        end += 1;
        if (isLast || words >= targetWords - assignedWords) break;
      }
      if (isLast) end = sourceScenes.length;
      const assignedScenes = sourceScenes.slice(sceneOffset, end);
      sceneOffset = end;
      assignedWords += part.wordCount;
      return { ...part, scenes: assignedScenes };
    });
  }

  return { splitIntoSentences, countWords, splitNarrationIntoParts, distributeScenesAcrossParts };
});
