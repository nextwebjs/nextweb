<?php
// deliberate bug: reads an undefined variable in the footer (PHP warning, page still renders)
add_action( 'wp_footer', function () { echo '<!-- example-warn ' . $undefined_footer_note . ' -->'; } );
