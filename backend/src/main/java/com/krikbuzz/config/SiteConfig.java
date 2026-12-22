package com.krikbuzz.config;

import java.time.Duration;
import org.springframework.boot.autoconfigure.web.WebProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.ViewControllerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Serves the built website when {@code SITE_LOCATION} points at it, so one server can run everything. The addresses of
 * the pages exist only in the browser, so all of them get {@code index.html}.
 */
@Configuration
class SiteConfig implements WebMvcConfigurer {

    private final String[] locations;

    SiteConfig(WebProperties web) {
        this.locations = web.getResources().getStaticLocations();
    }

    @Override
    public void addViewControllers(ViewControllerRegistry registry) {
        for (String page : new String[] {"/", "/matches/{matchId}", "/matches/{matchId}/{tab}"}) {
            registry.addViewController(page).setViewName("forward:/index.html");
        }
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        // Vite puts a hash of the content in these file names, so they never change.
        String[] assets = new String[locations.length];
        for (int i = 0; i < locations.length; i++) {
            assets[i] = locations[i] + (locations[i].endsWith("/") ? "" : "/") + "assets/";
        }
        registry.addResourceHandler("/assets/**").addResourceLocations(assets)
                .setCacheControl(CacheControl.maxAge(Duration.ofDays(365)).immutable());
    }
}
