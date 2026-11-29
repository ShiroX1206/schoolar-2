FROM php:8.4-apache

RUN docker-php-ext-install mysqli \
    && a2enmod headers rewrite

COPY deploy/schoolar.conf /etc/apache2/conf-available/schoolar.conf
COPY deploy/php.ini /usr/local/etc/php/conf.d/schoolar.ini
RUN a2enconf schoolar && apache2ctl -t

WORKDIR /var/www/html/SCHOOlar
COPY index.html login.html register.html forgot-password.html ./
COPY manifest.webmanifest service-worker.js offline.html ./
COPY Admin ./Admin/
COPY User ./User/
COPY api ./api/
COPY css ./css/
COPY icons ./icons/
COPY images ./images/
COPY javascript ./javascript/
COPY deploy/create-admin.php /opt/schoolar/create-admin.php
