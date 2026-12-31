<?php
$nim_label = defined('NIM_SITE_LABEL') ? NIM_SITE_LABEL : 'no label';
?><!doctype html>
<html <?php language_attributes(); ?>>
<head><meta charset="<?php bloginfo('charset'); ?>"><?php wp_head(); ?></head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>
<header><h1><?php bloginfo('name'); ?></h1></header>
<main>
<p id="theme-marker">shared theme v5</p>
<p id="site-label"><?php echo esc_html($nim_label); ?></p>
<?php if (have_posts()) : while (have_posts()) : the_post(); ?>
<article><h2><?php the_title(); ?></h2><?php the_content(); ?></article>
<?php endwhile; endif; ?>
</main>
<?php wp_footer(); ?>
</body></html>
