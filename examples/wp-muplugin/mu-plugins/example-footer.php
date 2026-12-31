<?php
/**
 * Plugin Name: Example Footer Note
 * Description: Hand-dropped must-use plugin for the build-story run.
 */
add_action('wp_footer', function () {
    echo '<!-- example-mu-footer -->';
    echo '<p id="example-mu-footer">dropped in by hand, never activated</p>';
});
