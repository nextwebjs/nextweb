# wp-woocommerce: a WooCommerce store on Nextweb

## What this demo shows

WooCommerce installed into a WordPress site deployed by Nextweb, with WordPress, PHP and MariaDB managed by the same Nextweb folder. Product pages and the WooCommerce Store API work without extra rewrite configuration.

## Set up and run

In a Nextweb folder:

```sh
./nextweb start
./nextweb -q 'pkg install wordpress'
./nextweb deploy wooshop to shop.example.local using wordpress
./nextweb apply -y
# finish the WordPress installer in the browser
W=nextweb_server/sites/wooshop/wordpress
```

`nextweb-site.json` is the site configuration Nextweb recorded after `apply`, with an example domain. It is for reference; the `deploy` command above creates it, and you don't need to copy the file. Nextweb generates `wordpress/wp-config.php`, including the database settings.

This run used stock WordPress with no `wp-config-local.php` or mu-plugin. Add WooCommerce:

```sh
curl -L -o /tmp/woocommerce.zip https://downloads.wordpress.org/plugin/woocommerce.latest-stable.zip
unzip -q /tmp/woocommerce.zip -d "$W/wp-content/plugins/"
mkdir -p "$W/wp-content/uploads/wc-logs"
```

1. In wp-admin, open **Plugins** and activate **WooCommerce**.
2. Create a simple product under **Products > Add new**.
3. WooCommerce starts in Coming Soon mode. Launch the store in WooCommerce's settings when you want visitors to see the storefront.
4. Check the Store API, replacing the host and cookie jar path as needed:

```sh
curl -s -c /tmp/woo-cookies -D - http://<site-url>/wp-json/wc/store/v1/cart
curl -s http://<site-url>/wp-json/wc/store/v1/products
# copy the Nonce response header from the cart request
curl -s -b /tmp/woo-cookies -c /tmp/woo-cookies -H 'Content-Type: application/json' -H 'Nonce: <nonce>' \
  -d '{"id":<product-id>,"quantity":2}' http://<site-url>/wp-json/wc/store/v1/cart/add-item
```

The download URL above gets the latest stable release; the recorded run used WooCommerce 11.4.1.

## Measured results

Recorded on Wednesday 2026-12-23 with NextWeb v1.0.0-beta.5.rc.3 (build 187), PHP 8.3.36, MariaDB 11.4.5, WordPress 7.1.3 and WooCommerce 11.4.1 on Linux x64. These are single-run numbers from one machine.

- `deploy` to activated WooCommerce: **14.68 s** of scripted time (**16.04 s** including the check that WordPress was already installed). Activation took **3.12 s**.
- WooCommerce download: **18,016,170 bytes**, unpacked to **77 MB**.
- Created a simple product at **$19.99**. The Store API add-to-cart request for 2 items returned **201** with a total of **$39.98**.
- Average of 5 guest GETs, opcache off: `/shop/` **424.2 ms**; `/wp-json/wc/store/v1/products` **361.7 ms**.
- The next day, a guest Store API checkout with cash on delivery enabled for the test returned **200** and created an order in `processing` status. Cash on delivery was switched off again afterwards.

## Known limitations

- A guest recheck on 2026-12-24 found that `/shop/`, the product page, `/cart/` and `/checkout/` all showed the Coming Soon page, with no add-to-cart button. The Store API still added items and completed the test order. The storefront was not retested after turning Coming Soon mode off.
- The bundled PHP has no `SoapClient`, which SOAP-based payment or shipping gateways may need.
- `wp_remote_post()` and `wp_remote_get()` failed in WooCommerce's System Status check.
- `wp-content/uploads/wc-logs/` was not writable until the directory was created.
- The test machine had no `/usr/sbin/sendmail`, so WordPress mail was not sent. Use an SMTP plugin or a local mail program.
- Bundled `php-cgi` ran with opcache off by default.
