package com.spentra.backend;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

/**
 * Applies the Flyway migrations to an empty database and lets Hibernate validate
 * the entities against the result, so schema and entities cannot drift apart.
 */
@SpringBootTest(properties = {
        "spring.flyway.enabled=true",
        "spring.jpa.hibernate.ddl-auto=validate",
        "spring.datasource.url=jdbc:h2:mem:migrationtest;DB_CLOSE_DELAY=-1;MODE=PostgreSQL"
})
class SchemaMigrationTest {

    @Autowired
    private Flyway flyway;

    @Test
    void migrationsApplyAndEntitiesMatchSchema() {
        assertEquals("2", flyway.info().current().getVersion().getVersion());
        assertEquals(0, flyway.info().pending().length);
    }
}
