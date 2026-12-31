<?php
// deliberate bug: calls a function that does not exist on init (fatal)
add_action( 'init', function () { example_function_that_does_not_exist(); } );
