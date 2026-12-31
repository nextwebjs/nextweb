<?php
add_action('wp_enqueue_scripts', function () {
    wp_enqueue_style('nim-shared', get_template_directory_uri() . '/style.css', array(), (string) filemtime(get_template_directory() . '/style.css'));
});
add_action('after_setup_theme', function () { add_theme_support('title-tag'); });
