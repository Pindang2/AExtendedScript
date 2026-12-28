var target = appx.comp.getMostRecentlyUsed();
if (target) {
    appx.comp.setShowLayerNames(target, true);
    appx.comp.setShowBlendModes(target, true);
    $.writeln(target.name);
    $.writeln(appx.comp.getShowLayerNames(target));
    $.writeln(appx.comp.getShowBlendModes(target));
}
