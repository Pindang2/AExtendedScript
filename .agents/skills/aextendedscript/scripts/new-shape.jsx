var commands = appx.appCommand;
var found = commands.search("shape layer");
for (var i = 0; i < found.length; i++) {
    $.writeln(found[i].alias + " " + found[i].available);
}
var comp = app.project.activeItem;
var count = comp.numLayers;
var result = commands.run("layer.newShape");
$.writeln(result.status + " / layers added: " + (comp.numLayers - count));
