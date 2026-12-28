// The welcome message. The window shows it while the page is still loading (webview.qml), the page
// after somebody has signed in, or when Proteus wakes up after hours (proteusWelcome.js).
function proteusGreeting(name, hour) {
    // From this hour on
    var greetings = [
        [0, 'One more for tonight{, }?'],
        [1, 'Still awake{, }?'],
        [5, 'Good morning{, }'],
        [11, 'Time for a break{, }?'],
        [14, 'Good afternoon{, }'],
        [18, 'Good evening{, }'],
        [22, 'One more for tonight{, }?']
    ];
    if (hour === undefined) hour = new Date().getHours();
    return greetings.filter(function (g) { return hour >= g[0]; }).pop()[1].replace('{, }', function () { return name ? ', ' + name : ''; });
}
