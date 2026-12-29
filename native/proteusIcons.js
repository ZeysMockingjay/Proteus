// The icons of Proteus: thin lines on a grid of 24, drawn for this project.
//
// The web app takes its icons from a font, and from pictures in the page. Both keep their place
// and their meaning here, only the shape is another one: it is laid over a surface in the colour of
// the text as a mask. An icon that is not in this list stays as it was.
(() => {
    const HEART = 'M12 19.6 4.9 12.6a4.55 4.55 0 0 1 6.45-6.42l.65.65.65-.65a4.55 4.55 0 0 1 6.45 6.42z';
    const SPEAKER = 'M4 9.8v4.4h3.3l4.5 3.9V5.9L7.3 9.8z';
    const FRAME = 'M5.5 5h13A1.5 1.5 0 0 1 20 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-11A1.5 1.5 0 0 1 5.5 5z';
    const SHELF = 'M8.2 4h10.3A1.5 1.5 0 0 1 20 5.5v10.3a1.5 1.5 0 0 1-1.5 1.5H8.2a1.5 1.5 0 0 1-1.5-1.5V5.5A1.5 1.5 0 0 1 8.2 4zM4 7.6v10.9A1.5 1.5 0 0 0 5.5 20h10.9';
    const SCREEN = 'M5.5 5.5h13A1.5 1.5 0 0 1 20 7v10a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17V7a1.5 1.5 0 0 1 1.5-1.5z';
    const WORDS = 'M7.3 11.2h3M13.2 11.2h3.5M7.3 14.8h5M15.2 14.8h1.5';
    const circle = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
    const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="1.25" fill="#000" stroke="none"/>`;
    const line = d => `<path d="${d}"/>`;
    const solid = d => `<path d="${d}" fill="#000"/>`;
    // What is on is filled, and its lines are cut out
    const cut = (shape, lines) => `<mask id="m"><path d="M0 0h24v24H0z" fill="#fff" stroke="none"/><path d="${lines}" stroke-width="1.9"/></mask><path d="${shape}" fill="#000" mask="url(#m)"/>`;
    const thick = d => `<path d="${d}" stroke-width="2.3"/>`;
    // How far the buttons go, as set in Jellyfin
    const number = n => `<text x="12" y="16" text-anchor="middle" font-family="Geist, sans-serif" font-size="7.6" font-weight="600" fill="#000" stroke="none">${n}</text>`;

    const BACK = 'M4.6 4.6v4.6h4.6M4.9 9.2a7.8 7.8 0 1 1-.6 4.6';
    const FORTH = 'M19.4 4.6v4.6h-4.6M19.1 9.2a7.8 7.8 0 1 0 .6 4.6';

    // Name: [drawing, names in the font, names of the pictures]
    const icons = {
        heart: [line(HEART), 'favorite favorite_border', 'FavoriteIcon FavoriteBorderIcon'],
        shelf: [line(SHELF) + solid('M11.8 8v5.4l4.3-2.7z'), 'video_library', 'VideoLibraryIcon'],
        film: [line('M5.5 5h13A1.5 1.5 0 0 1 20 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-11A1.5 1.5 0 0 1 5.5 5zM4 10h16M9.3 5 7 10M14.3 5 12 10M19 5.2 17 10'), 'movie', 'MovieIcon'],
        tv: [line('M5 5h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 17H5a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 5 5zM8.5 20h7'), 'tv', 'TvIcon'],
        people: [line(circle(9, 8.3, 3.1) + 'M3.2 18.8c.2-2.9 2.6-4.6 5.8-4.6s5.6 1.7 5.8 4.6M15.6 5.4a3.1 3.1 0 0 1 0 5.8M17.6 14.5c1.9.6 3 2.1 3.2 4.3'), 'groups', 'GroupsIcon'],
        cast: [line('M3.8 8V6.5A1.5 1.5 0 0 1 5.3 5h13.4a1.5 1.5 0 0 1 1.5 1.5v11a1.5 1.5 0 0 1-1.5 1.5H14M3.8 11.6a7.4 7.4 0 0 1 7.4 7.4M3.8 15.2A3.8 3.8 0 0 1 7.6 19') + dot(4.6, 18.4), 'cast', 'CastIcon CastConnectedIcon'],
        search: [line(circle(10.8, 10.8, 6.3) + 'M19.8 19.8l-4.5-4.5'), 'search', 'SearchIcon'],
        person: [line(circle(12, 8.2, 3.6) + 'M5 19.6c.4-3.4 3.2-5.3 7-5.3s6.6 1.9 7 5.3'), 'person account_circle', 'PersonIcon AccountCircleIcon'],
        back: [line('M19.5 12H4.8M11 5.8 4.8 12l6.2 6.2'), 'arrow_back', 'ArrowBackIcon'],
        home: [line('M4.5 10.8 12 4.6l7.5 6.2v7.7a1.4 1.4 0 0 1-1.4 1.4h-3.6v-5.6h-5v5.6H5.9a1.4 1.4 0 0 1-1.4-1.4z'), 'home', 'HomeIcon'],
        cog: [line(circle(12, 12, 6.1) + circle(12, 12, 2.4) + 'M12 3.4v2.5M12 18.1v2.5M3.4 12h2.5M18.1 12h2.5M5.9 5.9l1.8 1.8M16.3 16.3l1.8 1.8M5.9 18.1l1.8-1.8M16.3 7.7l1.8-1.8'), 'settings', 'SettingsIcon'],
        sliders: [line('M4 7.5h8.6M17 7.5h3M4 16.5h3M11.4 16.5H20' + circle(14.8, 7.5, 2.2) + circle(9.2, 16.5, 2.2)), 'tune', 'TuneIcon'],
        close: [line('M6 6l12 12M18 6 6 18'), 'close', 'CloseIcon'],
        menu: [line('M4.5 7.5h15M4.5 12h15M4.5 16.5h15'), 'menu', 'MenuIcon'],
        leave: [line('M9.6 4.5H6A1.5 1.5 0 0 0 4.5 6v12A1.5 1.5 0 0 0 6 19.5h3.6M15.5 16.2l4.2-4.2-4.2-4.2M19.7 12H9.6'), 'exit_to_app logout', 'LogoutIcon'],
        server: [line('M6 4.5h12A1.5 1.5 0 0 1 19.5 6v3A1.5 1.5 0 0 1 18 10.5H6A1.5 1.5 0 0 1 4.5 9V6A1.5 1.5 0 0 1 6 4.5zM6 13.5h12a1.5 1.5 0 0 1 1.5 1.5v3a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18v-3A1.5 1.5 0 0 1 6 13.5z') + dot(8, 7.5) + dot(8, 16.5), 'storage', 'StorageIcon'],
        download: [line('M12 4.5v10.8M7.4 11l4.6 4.6 4.6-4.6M5 19.5h14'), 'get_app file_download download', 'DownloadIcon FileDownloadIcon'],
        shuffle: [line('M4 7.5h2.9c1.6 0 2.7.7 3.5 2l3.2 5c.8 1.3 1.9 2 3.5 2H20M17.3 4.8 20 7.5l-2.7 2.7M17.3 13.8l2.7 2.7-2.7 2.7M4 16.5h2.9c1 0 1.8-.3 2.5-.8M14.6 8.3c.7-.5 1.5-.8 2.5-.8H20'), 'shuffle', 'ShuffleIcon'],
        play: [solid('M8.2 5.8v12.4L18.4 12z'), 'play_arrow', 'PlayArrowIcon'],
        playRound: [line(circle(12, 12, 8)) + solid('M10.2 8.7v6.6l5.3-3.3z'), 'play_circle_filled play_circle_outline', 'PlayCircleIcon'],
        pause: [thick('M9 6.3v11.4M15 6.3v11.4'), 'pause', 'PauseIcon'],
        stop: [line('M7.5 6h9A1.5 1.5 0 0 1 18 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 16.5v-9A1.5 1.5 0 0 1 7.5 6z'), 'stop', 'StopIcon'],
        previous: [solid('M18 6.8v10.4L9.6 12z') + line('M6.2 6.5v11'), 'skip_previous', 'SkipPreviousIcon'],
        next: [solid('M6 6.8v10.4l8.4-5.2z') + line('M17.8 6.5v11'), 'skip_next', 'SkipNextIcon'],
        chapterBack: [line('M11.5 7 6.5 12l5 5M17.5 7l-5 5 5 5'), 'undo', ''],
        chapterNext: [line('M12.5 7l5 5-5 5M6.5 7l5 5-5 5'), 'redo', ''],
        captions: [line(SCREEN + WORDS), 'closed_caption closed_caption_off subtitles', 'ClosedCaptionIcon'],
        sound: [line('M4 10.3v3.4M8 7.3v9.4M12 4.6v14.8M16 8.2v7.6M20 10.5v3'), 'audiotrack', ''],
        loud: [line(SPEAKER + 'M15 9.3a3.9 3.9 0 0 1 0 5.4M17.5 6.9a7.3 7.3 0 0 1 0 10.2'), 'volume_up', 'VolumeUpIcon'],
        quiet: [line(SPEAKER + 'M15 9.3a3.9 3.9 0 0 1 0 5.4'), 'volume_down', ''],
        mute: [line(SPEAKER + 'M15.6 9.9l4.2 4.2M19.8 9.9l-4.2 4.2'), 'volume_off volume_mute', 'VolumeOffIcon'],
        full: [line('M4.5 9V6A1.5 1.5 0 0 1 6 4.5h3M15 4.5h3A1.5 1.5 0 0 1 19.5 6v3M19.5 15v3a1.5 1.5 0 0 1-1.5 1.5h-3M9 19.5H6A1.5 1.5 0 0 1 4.5 18v-3'), 'fullscreen', 'FullscreenIcon'],
        small: [line('M9 4.5v3A1.5 1.5 0 0 1 7.5 9h-3M15 4.5v3A1.5 1.5 0 0 0 16.5 9h3M19.5 15h-3a1.5 1.5 0 0 0-1.5 1.5v3M9 19.5v-3A1.5 1.5 0 0 0 7.5 15h-3'), 'fullscreen_exit', 'FullscreenExitIcon'],
        mini: [line(FRAME) + solid('M12.5 12.5h4.5v3.5h-4.5z'), 'picture_in_picture_alt', ''],
        airplay: [line('M7 16.5H5.5A1.5 1.5 0 0 1 4 15V6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5V15a1.5 1.5 0 0 1-1.5 1.5H17M12 14.5l4 5H8z'), 'airplay', ''],
        dots: [dot(12, 6) + dot(12, 12) + dot(12, 18), 'more_vert', 'MoreVertIcon'],
        check: [line('M5.5 12.6l4.3 4.3 8.7-9.3'), 'check', 'CheckIcon'],
        left: [line('M14.5 6l-6 6 6 6'), 'chevron_left navigate_before', 'ChevronLeftIcon NavigateBeforeIcon'],
        right: [line('M9.5 6l6 6-6 6'), 'chevron_right navigate_next', 'ChevronRightIcon NavigateNextIcon'],
        down: [line('M6 9.5l6 6 6-6'), 'keyboard_arrow_down expand_more', 'ExpandMoreIcon ArrowDropDownIcon KeyboardArrowDownIcon'],
        again: [line(BACK), 'replay', 'ReplayIcon'],
        trailer: [line(FRAME + 'M8 5v14M16 5v14M4 9.7h4M4 14.3h4M16 9.7h4M16 14.3h4'), 'theaters', 'TheatersIcon'],
        bookmark: [line('M7.5 4.5h9A1.5 1.5 0 0 1 18 6v13.5l-6-4-6 4V6a1.5 1.5 0 0 1 1.5-1.5z'), 'watchlist bookmark bookmark_border', 'BookmarkIcon'],
        bin: [line('M5 7.2h14M9.5 7V5.5A1 1 0 0 1 10.5 4.5h3a1 1 0 0 1 1 1V7M6.8 7.2l.8 11a1.5 1.5 0 0 0 1.5 1.3h5.8a1.5 1.5 0 0 0 1.5-1.3l.8-11M10.3 10.8v5M13.7 10.8v5'), 'delete', 'DeleteIcon'],
        compass: [line(circle(12, 12, 8) + 'M15.3 8.7l-1.9 4.7-4.7 1.9 1.9-4.7z'), 'explore', ''],
        devices: [line('M4.5 16V7A1.5 1.5 0 0 1 6 5.5h12.5M3 18.8h8M15.5 9h3.7a1.3 1.3 0 0 1 1.3 1.3v7.2a1.3 1.3 0 0 1-1.3 1.3h-3.7a1.3 1.3 0 0 1-1.3-1.3v-7.2A1.3 1.3 0 0 1 15.5 9z'), 'devices_other', 'AppSettingsAltIcon'],
        keyboard: [line('M5 6.5h14A1.5 1.5 0 0 1 20.5 8v8a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 16V8A1.5 1.5 0 0 1 5 6.5zM8.5 14.5h7') + [7, 10.3, 13.7, 17].map(x => `<circle cx="${x}" cy="10.5" r=".9" fill="#000" stroke="none"/>`).join(''), 'keyboard', ''],
        dice: [line('M7 4.5h10A2.5 2.5 0 0 1 19.5 7v10a2.5 2.5 0 0 1-2.5 2.5H7A2.5 2.5 0 0 1 4.5 17V7A2.5 2.5 0 0 1 7 4.5z') + dot(8.7, 8.7) + dot(12, 12) + dot(15.3, 15.3), '', ''],
        grid: [line('M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z'), 'grid_view apps view_module', 'AppsIcon ViewModuleIcon'],
        phone: [line('M8.5 3.5h8A1.5 1.5 0 0 1 18 5v14a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 7 19v-2.5M7 7V5a1.5 1.5 0 0 1 1.5-1.5M3.5 11.8h11M11.3 8.6l3.2 3.2-3.2 3.2M11.5 18h2'), '', 'PhonelinkLockIcon'],
        castOn: [line('M3.8 8V6.5A1.5 1.5 0 0 1 5.3 5h13.4a1.5 1.5 0 0 1 1.5 1.5v11a1.5 1.5 0 0 1-1.5 1.5H14M3.8 11.6a7.4 7.4 0 0 1 7.4 7.4M3.8 15.2A3.8 3.8 0 0 1 7.6 19') + dot(4.6, 18.4) + solid('M9 8.6h7.6v6.8h-3A11 11 0 0 0 9 10z'), 'cast_connected', 'CastConnectedIcon'],
        refresh: [line(FORTH), 'refresh', 'RefreshIcon'],
        star: [solid('M12 4.8l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z'), 'star', 'StarIcon'],
        warning: [line('M12 5.2 20 19H4zM12 10.2v4') + '<circle cx="12" cy="16.6" r=".9" fill="#000" stroke="none"/>', 'warning', 'WarningIcon'],
        pauseRound: [line(circle(12, 12, 8)) + thick('M10.2 9.4v5.2M13.8 9.4v5.2'), 'pause_circle_filled pause_circle_outline', 'PauseCircleIcon'],
        repeat: [line('M7 4.4 4.4 7 7 9.6M4.4 7h11.2a4 4 0 0 1 4 4v.8M17 19.6l2.6-2.6-2.6-2.6M19.6 17H8.4a4 4 0 0 1-4-4v-.8'), 'repeat', 'RepeatIcon'],
        repeatOne: [line('M7 4.4 4.4 7 7 9.6M4.4 7h11.2a4 4 0 0 1 4 4v.8M17 19.6l2.6-2.6-2.6-2.6M19.6 17H8.4a4 4 0 0 1-4-4v-.8') + '<text x="12" y="14.4" text-anchor="middle" font-family="Geist, sans-serif" font-size="6.6" font-weight="600" fill="#000" stroke="none">1</text>', 'repeat_one', 'RepeatOneIcon'],
        save: [line('M6 4.5h9.8l3.7 3.7V18a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V6A1.5 1.5 0 0 1 6 4.5zM8.2 4.8v3.8h6.4V4.8M8 19.2v-5.6h8v5.6'), 'save', 'SaveIcon'],
        peopleAdd: [line(circle(9, 8.3, 3.1) + 'M3.2 18.8c.2-2.9 2.6-4.6 5.8-4.6s5.6 1.7 5.8 4.6M18.2 8v5M15.7 10.5h5'), 'group_add', 'GroupAddIcon'],
        remote: [line('M9.7 9.5h4.6A1.5 1.5 0 0 1 15.8 11v8a1.5 1.5 0 0 1-1.5 1.5H9.7A1.5 1.5 0 0 1 8.2 19v-8a1.5 1.5 0 0 1 1.5-1.5zM8.8 6.4a4.8 4.8 0 0 1 6.4 0M6.7 4a8 8 0 0 1 10.6 0') + dot(12, 13), 'settings_remote', 'SettingsRemoteIcon'],
        filter: [line('M4.5 5.5h15l-5.7 7v6.2l-3.6-2v-4.2z'), 'filter_alt filter_list', 'FilterAltIcon FilterListIcon'],
        letters: [line('M7.5 5v14M4.4 16l3.1 3.1 3.1-3.1M13.6 10.6l2.9-6 2.9 6M14.5 8.8h4M13.9 13.8h5.2l-5.2 5.4h5.2'), 'sort_by_alpha', 'SortByAlphaIcon'],
        add: [line('M12 5.5v13M5.5 12h13'), 'add', 'AddIcon'],
        info: [line(circle(12, 12, 8) + 'M12 11.2v4.6') + '<circle cx="12" cy="8.3" r=".95" fill="#000" stroke="none"/>', 'info info_outline', 'InfoIcon InfoOutlinedIcon'],
        edit: [line('M4.8 19.2l.9-3.9L16.2 4.8a1.5 1.5 0 0 1 2.1 0l.9.9a1.5 1.5 0 0 1 0 2.1L8.7 18.3zM14.3 6.7l3 3'), 'edit', 'EditIcon'],
        folder: [line('M4 17.5v-11A1.5 1.5 0 0 1 5.5 5h4l2 2.5h7A1.5 1.5 0 0 1 20 9v8.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z'), 'folder', 'FolderIcon']
    };

    const picture = content => 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + content + '</svg>') + '")';
    const on = 'html:not([data-theme="light"])';
    const laid = mask => `mask: ${mask} center / contain no-repeat;`;
    // Lists instead of ":is()", which the browser would have to try on every element of the page
    const PARTS = ['path', 'g', 'circle', 'rect', 'polygon'];
    const list = (places, after = '') => places.map(where => `${on} ${where}${after}`).join(', ');
    const empty = places => `${PARTS.map(part => list(places, ` > ${part}`)).join(', ')} { display: none; }\n`;
    const glyph = (where, content) => `${list([where].flat(), '::before')} { content: ""; display: block; width: 1em; height: 1em; background: currentColor; ${laid(picture(content))} }\n`;

    const length = (name, usual) => {
        const user = window.ApiClient?.getCurrentUserId?.();
        const set = +localStorage.getItem(`${user}-${name}`) || +localStorage.getItem(name) || usual;
        return Math.round(set / 1000);
    };
    const draw = () => {
        let css = '';
        for (const [content, names, pictures] of Object.values(icons)) {
            const glyphs = names.split(' ').filter(Boolean).map(name => `.material-icons.${name}`);
            if (glyphs.length) css += glyph(glyphs, content);
            const drawn = pictures.split(' ').filter(Boolean).map(name => `svg[data-testid="${name}"]`);
            if (!drawn.length) continue;
            css += `${list(drawn)} { background: currentColor; ${laid(picture(content))} }\n${empty(drawn)}`;
        }
        // What is liked is filled
        css += glyph('.material-icons.favorite.ratingbutton-icon-withrating', solid(HEART));
        const liked = 'svg[data-testid="FavoriteIcon"].MuiSvgIcon-colorError';
        css += `${on} ${liked} { ${laid(picture(solid(HEART)))} }\n`;
        // So is what has been watched, and the button of the subtitles while there are some
        css += glyph('.material-icons.check.playstatebutton-icon-played', cut(circle(12, 12, 8.2), 'M8.2 12.4l2.7 2.7 5-5.6'));
        css += glyph('.videoOsdBottom .btnSubtitles .material-icons', icons.captions[0]);
        css += glyph('.videoOsdBottom .btnSubtitles .material-icons', cut(SCREEN, WORDS)).replaceAll(on, `${on}[data-proteus-subtitles]`);
        css += glyph('.videoOsdBottom .btnFullscreen .material-icons', icons.full[0]);
        css += glyph('.videoOsdBottom .btnFullscreen .material-icons', icons.small[0]).replaceAll(on, `${on}[data-proteus-full]`);
        for (const n of [5, 10, 15, 30]) {
            css += glyph(`.material-icons.replay_${n}`, line(BACK) + number(n));
            css += glyph(`.material-icons.forward_${n}`, line(FORTH) + number(n));
        }
        css += glyph('.videoOsdBottom .btnRewind .material-icons', line(BACK) + number(length('skipBackLength', 10000)));
        css += glyph('.videoOsdBottom .btnFastForward .material-icons', line(FORTH) + number(length('skipForwardLength', 30000)));
        // Buttons of add-ons. They name their icons in the text, or bring a picture of their own.
        const own = [
            ['#je-native-tab-link-requests > .material-icons', icons.download[0], 24],
            ['#je-header-launcher > .material-icons', icons.grid[0], 24],
            ['#jellyfinEnhancedUserMenuLink .material-icons', icons.sliders[0], 24],
            ['[data-kefin-custom-user-menu-link^="Watchlist"] .material-icons', icons.bookmark[0], 24],
            ['.videoOsdBottom .btnJellysleep.btnJellysleep.btnJellysleep .material-icons.material-icons', line('M19 14.3A7.7 7.7 0 1 1 9.7 5a6.2 6.2 0 0 0 9.3 9.3z'), 22],
            ['.videoOsdBottom #jeBookmarkBtn .material-icons', line('M17.5 12.5v7l-5.5-3.7-5.5 3.7V6A1.5 1.5 0 0 1 8 4.5h4M17.5 4v5M15 6.5h5'), 22],
            ['.videoOsdBottom #enhancedSettingsBtn .material-icons', icons.sliders[0], 22]
        ];
        // Pages of the server have only their name in the bar at the top
        const tab = '.MuiButton-root[id^="customTabButton_"]';
        css += glyph(tab, icons.bookmark[0]).replaceAll('1em', '20px') + `${on} ${tab}::before { margin: 0 8px 0 -2px; }\n`;
        for (const [where, content, size] of own) {
            css += glyph(where, content).replaceAll('1em', `${size}px`);
            css += `${on} ${where} { font-size: 0 !important; min-width: ${size}px; min-height: ${size}px; }\n`;
        }
        for (const [where, content] of [['#randomItemButton svg', icons.dice[0]], ['.videoOsdBottom #popupPreviewButton svg', line('M5 10.5h10.5A1.5 1.5 0 0 1 17 12v5.5a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5V12A1.5 1.5 0 0 1 5 10.5zM6.5 7.6h11.7A1.6 1.6 0 0 1 19.8 9.2v6M9.5 4.7h11')]]) {
            css += `${on} ${where} { background: currentColor; ${laid(picture(content))} }\n${empty([where])}`;
        }
        return css;
    };

    // The size says for certain whether the window fills the screen
    const look = () => {
        const full = window.innerHeight >= screen.height - 1 && window.innerWidth >= screen.width - 1;
        // This runs before the page has any element
        if (full === wasFull || !document.documentElement) return;
        wasFull = full;
        document.documentElement.toggleAttribute('data-proteus-full', full);
        const player = window.proteusPlayback?._currentPlayer;
        if (player) window.Events?.trigger(player, 'fullscreenchange'); // for the name of the button
    };
    let wasFull = false;
    window.addEventListener('resize', look);
    document.addEventListener('DOMContentLoaded', look);
    look();

    const sheet = new CSSStyleSheet();
    const isOn = () => window.jmpInfo.settings?.main?.glassLook !== false;
    const apply = () => {
        const others = document.adoptedStyleSheets.filter(s => s !== sheet);
        document.adoptedStyleSheets = isOn() ? [...others, sheet] : others;
    };
    sheet.replaceSync(draw());
    apply();
    window.jmpInfo.settingsUpdate?.push(section => { if (section === 'main') apply(); });
    // The lengths are known once somebody is signed in, and may change in the settings
    let drawn = '';
    document.addEventListener('viewshow', () => {
        if (!/[/]video/.test(location.hash)) return;
        const now = [length('skipBackLength', 10000), length('skipForwardLength', 30000)].join();
        if (now === drawn) return;
        drawn = now;
        sheet.replaceSync(draw());
    });
})();
