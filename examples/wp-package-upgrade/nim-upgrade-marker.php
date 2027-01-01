<?php
// Custom marker used to check that site customizations survive a package upgrade.
add_action('wp_footer', function () {
    echo '<p id="nim-upgrade-marker">custom footer before upgrade</p>';
});
