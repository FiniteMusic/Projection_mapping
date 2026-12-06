
USE projection_mapping;

CREATE TABLE IF NOT EXISTS objects_3d (
    id CHAR(36) PRIMARY KEY,

    project_id CHAR(36) NOT NULL,

    name VARCHAR(100) NOT NULL,

    geometry JSON NOT NULL,

    transform JSON NOT NULL,

    media_id CHAR(36) NULL,

    color CHAR(7) NOT NULL DEFAULT '#FFFFFF',

    opacity DOUBLE NOT NULL DEFAULT 1,

    visible BOOLEAN NOT NULL DEFAULT TRUE,

    created_at DATETIME(3) NOT NULL
        DEFAULT CURRENT_TIMESTAMP(3),

    updated_at DATETIME(3) NOT NULL
        DEFAULT CURRENT_TIMESTAMP(3)
        ON UPDATE CURRENT_TIMESTAMP(3),

    INDEX idx_objects_3d_project (project_id),

    INDEX idx_objects_3d_media (media_id),

    CONSTRAINT fk_objects_3d_project
        FOREIGN KEY (project_id)
        REFERENCES projects(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_objects_3d_media
        FOREIGN KEY (media_id)
        REFERENCES media(id)
        ON DELETE SET NULL,

    CONSTRAINT chk_objects_3d_opacity
        CHECK (opacity >= 0 AND opacity <= 1),

    CONSTRAINT chk_objects_3d_visible
        CHECK (visible IN (0, 1)),

    CONSTRAINT chk_objects_3d_color
        CHECK (color REGEXP '^#[0-9A-Fa-f]{6}$')

) ENGINE=InnoDB;
