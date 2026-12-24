// Reserve space for the tabs, step controls, three caption lines and card padding.
// At large font sizes the surrounding vertical ScrollView remains available.
export function posePanelLayout(height: number, landscape: boolean, expanded?: boolean) {
  const maxHeight = Math.max(120, Math.min(360, Math.floor(height * .38)));
  const showOptions = expanded ?? (!landscape && maxHeight >= 313);
  const controls = 48 + 44 + (showOptions ? 64 : 0);
  const cardInsets = 12 + 51 + 10;
  const artworkHeight = landscape ? 78 : Math.max(84, Math.min(110, maxHeight - controls - cardInsets));
  return {showOptions, artworkHeight, maxHeight};
}
