import { MigrationInterface, QueryRunner, Table, TableColumn, TableForeignKey, TableIndex } from 'typeorm';

const EMAIL_INDEX = 'IDX_97672ac88f789774dd47f7c8be';
const VERIFICATION_INDEX = 'IDX_945333aaddfc5b9021b2ee94d5';
const RESET_INDEX = 'IDX_4e8c8c78bc87861c7fb6b44bd3';
const TASK_ASSIGNEE_INDEX = 'IDX_tasks_assignedToId';
const TASK_ASSIGNEE_FOREIGN_KEY = 'FK_tasks_assignedToId_users_id';

export class ReconcileCurrentSchema1797000000000 implements MigrationInterface {
    name = 'ReconcileCurrentSchema1797000000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await this.ensureUsersTable(queryRunner);
        await this.ensureTasksTable(queryRunner);
    }

    public async down(): Promise<void> {
        throw new Error('This schema reconciliation is forward-only to avoid deleting application data');
    }

    private async ensureUsersTable(queryRunner: QueryRunner): Promise<void> {
        if (!(await queryRunner.hasTable('users'))) {
            await queryRunner.createTable(new Table({
                name: 'users',
                engine: 'InnoDB',
                columns: [
                    new TableColumn({ name: 'id', type: 'int', isPrimary: true, isGenerated: true, generationStrategy: 'increment' }),
                    new TableColumn({ name: 'name', type: 'varchar', length: '100', isNullable: false }),
                    new TableColumn({ name: 'email', type: 'varchar', length: '100', isNullable: false }),
                    new TableColumn({ name: 'password', type: 'varchar', length: '255', isNullable: false }),
                    new TableColumn({ name: 'role', type: 'varchar', length: '20', default: "'user'", isNullable: false }),
                    new TableColumn({ name: 'isActive', type: 'tinyint', default: 1, isNullable: false }),
                    new TableColumn({ name: 'isVerified', type: 'tinyint', default: 0, isNullable: false }),
                    new TableColumn({ name: 'age', type: 'int', isNullable: true }),
                    new TableColumn({ name: 'verificationToken', type: 'varchar', length: '255', isNullable: true }),
                    new TableColumn({ name: 'verificationTokenExpiry', type: 'datetime', isNullable: true }),
                    new TableColumn({ name: 'resetPasswordToken', type: 'varchar', length: '255', isNullable: true }),
                    new TableColumn({ name: 'resetPasswordExpiry', type: 'datetime', isNullable: true }),
                    new TableColumn({ name: 'createdAt', type: 'datetime', precision: 6, default: 'CURRENT_TIMESTAMP(6)', isNullable: false }),
                    new TableColumn({ name: 'updatedAt', type: 'datetime', precision: 6, default: 'CURRENT_TIMESTAMP(6)', onUpdate: 'CURRENT_TIMESTAMP(6)', isNullable: false }),
                ],
                indices: [
                    new TableIndex({ name: EMAIL_INDEX, columnNames: ['email'], isUnique: true }),
                    new TableIndex({ name: VERIFICATION_INDEX, columnNames: ['verificationToken'], isUnique: true }),
                    new TableIndex({ name: RESET_INDEX, columnNames: ['resetPasswordToken'], isUnique: true }),
                ],
            }), true);
            return;
        }

        await this.ensureRequiredColumn(queryRunner, 'users', new TableColumn({
            name: 'id', type: 'int', isPrimary: true, isGenerated: true, generationStrategy: 'increment',
        }));
        await this.ensurePrimaryKey(queryRunner, 'users', 'id');
        await this.ensureRequiredColumn(queryRunner, 'users', new TableColumn({ name: 'name', type: 'varchar', length: '100' }));
        await this.ensureRequiredColumn(queryRunner, 'users', new TableColumn({ name: 'email', type: 'varchar', length: '100' }));
        await this.ensureRequiredColumn(queryRunner, 'users', new TableColumn({ name: 'password', type: 'varchar', length: '255' }));

        await this.ensureColumn(queryRunner, 'users', new TableColumn({
            name: 'role', type: 'varchar', length: '20', default: "'user'", isNullable: false,
        }));
        await this.ensureColumn(queryRunner, 'users', new TableColumn({ name: 'isActive', type: 'tinyint', default: 1, isNullable: false }));
        await this.ensureColumn(queryRunner, 'users', new TableColumn({ name: 'age', type: 'int', isNullable: true }));
        await this.ensureColumn(queryRunner, 'users', new TableColumn({ name: 'verificationToken', type: 'varchar', length: '255', isNullable: true }));
        await this.ensureColumn(queryRunner, 'users', new TableColumn({ name: 'verificationTokenExpiry', type: 'datetime', isNullable: true }));
        await this.ensureColumn(queryRunner, 'users', new TableColumn({ name: 'resetPasswordToken', type: 'varchar', length: '255', isNullable: true }));
        await this.ensureColumn(queryRunner, 'users', new TableColumn({ name: 'resetPasswordExpiry', type: 'datetime', isNullable: true }));

        if (!(await queryRunner.hasColumn('users', 'isVerified'))) {
            await queryRunner.addColumn('users', new TableColumn({
                name: 'isVerified', type: 'tinyint', default: 0, isNullable: false,
            }));
            await queryRunner.query('UPDATE `users` SET `isVerified` = 1 WHERE `verificationToken` IS NULL');
        }

        await this.ensureColumn(queryRunner, 'users', new TableColumn({
            name: 'createdAt', type: 'datetime', precision: 6, default: 'CURRENT_TIMESTAMP(6)', isNullable: false,
        }));
        await this.ensureColumn(queryRunner, 'users', new TableColumn({
            name: 'updatedAt', type: 'datetime', precision: 6, default: 'CURRENT_TIMESTAMP(6)',
            onUpdate: 'CURRENT_TIMESTAMP(6)', isNullable: false,
        }));

        await this.ensureUniqueIndex(queryRunner, 'users', 'email', EMAIL_INDEX);
        await this.ensureUniqueIndex(queryRunner, 'users', 'verificationToken', VERIFICATION_INDEX);
        await this.ensureUniqueIndex(queryRunner, 'users', 'resetPasswordToken', RESET_INDEX);
    }

    private async ensureTasksTable(queryRunner: QueryRunner): Promise<void> {
        if (!(await queryRunner.hasTable('tasks'))) {
            await queryRunner.createTable(new Table({
                name: 'tasks',
                engine: 'InnoDB',
                columns: this.taskColumns(),
                indices: [
                    new TableIndex({ name: TASK_ASSIGNEE_INDEX, columnNames: ['assignedToId'] }),
                ],
                foreignKeys: [this.assigneeForeignKey()],
            }), true);
            return;
        }

        await this.ensureRequiredColumn(queryRunner, 'tasks', new TableColumn({
            name: 'id', type: 'int', isPrimary: true, isGenerated: true, generationStrategy: 'increment',
        }));
        await this.ensurePrimaryKey(queryRunner, 'tasks', 'id');
        await this.ensureRequiredColumn(queryRunner, 'tasks', new TableColumn({
            name: 'title', type: 'varchar', length: '255',
        }));
        await this.ensureNullableColumn(queryRunner, 'tasks', new TableColumn({ name: 'description', type: 'text', isNullable: true }));
        await this.ensureColumn(queryRunner, 'tasks', new TableColumn({
            name: 'status', type: 'varchar', length: '20', default: "'todo'", isNullable: false,
        }));
        await this.ensureColumn(queryRunner, 'tasks', new TableColumn({
            name: 'priority', type: 'varchar', length: '20', default: "'medium'", isNullable: false,
        }));
        await this.ensureNullableColumn(queryRunner, 'tasks', new TableColumn({ name: 'dueDate', type: 'date', isNullable: true }));
        await this.ensureNullableColumn(queryRunner, 'tasks', new TableColumn({ name: 'assignedToId', type: 'int', isNullable: true }));
        await this.ensureColumn(queryRunner, 'tasks', new TableColumn({
            name: 'createdAt', type: 'datetime', precision: 6, default: 'CURRENT_TIMESTAMP(6)', isNullable: false,
        }));
        await this.ensureColumn(queryRunner, 'tasks', new TableColumn({
            name: 'updatedAt', type: 'datetime', precision: 6, default: 'CURRENT_TIMESTAMP(6)',
            onUpdate: 'CURRENT_TIMESTAMP(6)', isNullable: false,
        }));
        await this.ensureNullableColumn(queryRunner, 'tasks', new TableColumn({ name: 'attachmentUrl', type: 'varchar', length: '255', isNullable: true }));

        await this.ensureTaskAssigneeIndex(queryRunner);
        await this.ensureTaskAssigneeForeignKey(queryRunner);
    }

    private taskColumns(): TableColumn[] {
        return [
            new TableColumn({ name: 'id', type: 'int', isPrimary: true, isGenerated: true, generationStrategy: 'increment' }),
            new TableColumn({ name: 'title', type: 'varchar', length: '255', isNullable: false }),
            new TableColumn({ name: 'description', type: 'text', isNullable: true }),
            new TableColumn({ name: 'status', type: 'varchar', length: '20', default: "'todo'", isNullable: false }),
            new TableColumn({ name: 'priority', type: 'varchar', length: '20', default: "'medium'", isNullable: false }),
            new TableColumn({ name: 'dueDate', type: 'date', isNullable: true }),
            new TableColumn({ name: 'assignedToId', type: 'int', isNullable: true }),
            new TableColumn({ name: 'createdAt', type: 'datetime', precision: 6, default: 'CURRENT_TIMESTAMP(6)', isNullable: false }),
            new TableColumn({ name: 'updatedAt', type: 'datetime', precision: 6, default: 'CURRENT_TIMESTAMP(6)', onUpdate: 'CURRENT_TIMESTAMP(6)', isNullable: false }),
            new TableColumn({ name: 'attachmentUrl', type: 'varchar', length: '255', isNullable: true }),
        ];
    }

    private async ensureRequiredColumn(queryRunner: QueryRunner, tableName: string, column: TableColumn): Promise<void> {
        if (await queryRunner.hasColumn(tableName, column.name)) return;
        const [result] = await queryRunner.query(`SELECT COUNT(*) AS count FROM \`${tableName}\``);
        if (Number(result.count) > 0) {
            throw new Error(`Cannot safely add required ${tableName}.${column.name}; existing rows need a data-specific value`);
        }
        await queryRunner.addColumn(tableName, column);
    }

    private async ensureColumn(queryRunner: QueryRunner, tableName: string, column: TableColumn): Promise<void> {
        if (!(await queryRunner.hasColumn(tableName, column.name))) {
            await queryRunner.addColumn(tableName, column);
        }
    }

    private async ensureNullableColumn(queryRunner: QueryRunner, tableName: string, column: TableColumn): Promise<void> {
        const table = await queryRunner.getTable(tableName);
        const existing = table?.findColumnByName(column.name);
        if (!existing) {
            await queryRunner.addColumn(tableName, column);
        } else if (!existing.isNullable) {
            await queryRunner.changeColumn(tableName, existing, column);
        }
    }

    private async ensurePrimaryKey(queryRunner: QueryRunner, tableName: string, columnName: string): Promise<void> {
        const table = await queryRunner.getTable(tableName);
        if (table?.primaryColumns.length === 1 && table.primaryColumns[0].name === columnName) return;
        if (table?.primaryColumns.length) {
            throw new Error(`Cannot safely reconcile the primary key on ${tableName}`);
        }

        const [duplicates] = await queryRunner.query(
            `SELECT COUNT(*) AS count FROM (SELECT \`${columnName}\` FROM \`${tableName}\` GROUP BY \`${columnName}\` HAVING COUNT(*) > 1 OR \`${columnName}\` IS NULL) AS invalid_keys`
        );
        if (Number(duplicates.count) > 0) {
            throw new Error(`Cannot add a primary key on ${tableName}.${columnName}; duplicate or null values exist`);
        }

        await queryRunner.createPrimaryKey(tableName, [columnName]);
    }

    private async ensureUniqueIndex(
        queryRunner: QueryRunner,
        tableName: string,
        columnName: string,
        indexName: string
    ): Promise<void> {
        const table = await queryRunner.getTable(tableName);
        if (table?.indices.some(index =>
            index.isUnique && index.columnNames.length === 1 && index.columnNames[0] === columnName
        )) return;
        if (table?.indices.some(index => index.name === indexName)) {
            throw new Error(`Index ${indexName} exists but does not match the required unique index`);
        }

        const [duplicates] = await queryRunner.query(
            `SELECT COUNT(*) AS count FROM (SELECT \`${columnName}\` FROM \`${tableName}\` WHERE \`${columnName}\` IS NOT NULL GROUP BY \`${columnName}\` HAVING COUNT(*) > 1) AS duplicate_values`
        );
        if (Number(duplicates.count) > 0) {
            throw new Error(`Cannot create unique index ${indexName}; duplicate ${tableName}.${columnName} values exist`);
        }

        await queryRunner.createIndex(tableName, new TableIndex({
            name: indexName,
            columnNames: [columnName],
            isUnique: true,
        }));
    }

    private async ensureTaskAssigneeIndex(queryRunner: QueryRunner): Promise<void> {
        const table = await queryRunner.getTable('tasks');
        if (table?.indices.some(index => !index.isUnique && index.columnNames[0] === 'assignedToId')) return;
        if (table?.indices.some(index => index.name === TASK_ASSIGNEE_INDEX)) {
            throw new Error(`Index ${TASK_ASSIGNEE_INDEX} exists but is unique`);
        }
        await queryRunner.createIndex('tasks', new TableIndex({
            name: TASK_ASSIGNEE_INDEX,
            columnNames: ['assignedToId'],
        }));
    }

    private async ensureTaskAssigneeForeignKey(queryRunner: QueryRunner): Promise<void> {
        const table = await queryRunner.getTable('tasks');
        const matchingForeignKey = table?.foreignKeys.find(key =>
            key.columnNames.length === 1
            && key.columnNames[0] === 'assignedToId'
            && key.referencedTableName === 'users'
            && key.referencedColumnNames.length === 1
            && key.referencedColumnNames[0] === 'id'
        );
        if (matchingForeignKey) {
            if (matchingForeignKey.onDelete?.toUpperCase() === 'SET NULL') {
                return;
            }

            await this.assertNoOrphanedAssignees(queryRunner);
            await queryRunner.dropForeignKey('tasks', matchingForeignKey);
            await queryRunner.createForeignKey('tasks', this.assigneeForeignKey());
            return;
        }
        if (table?.foreignKeys.some(key => key.columnNames.includes('assignedToId'))) {
            throw new Error('An incompatible foreign key already exists for tasks.assignedToId');
        }

        await this.assertNoOrphanedAssignees(queryRunner);
        await queryRunner.createForeignKey('tasks', this.assigneeForeignKey());
    }

    private async assertNoOrphanedAssignees(queryRunner: QueryRunner): Promise<void> {
        const [orphans] = await queryRunner.query(
            'SELECT COUNT(*) AS count FROM `tasks` t LEFT JOIN `users` u ON u.`id` = t.`assignedToId` WHERE t.`assignedToId` IS NOT NULL AND u.`id` IS NULL'
        );
        if (Number(orphans.count) > 0) {
            throw new Error('Cannot add the task assignee foreign key while orphaned assignedToId values exist');
        }
    }

    private assigneeForeignKey(): TableForeignKey {
        return new TableForeignKey({
            name: TASK_ASSIGNEE_FOREIGN_KEY,
            columnNames: ['assignedToId'],
            referencedTableName: 'users',
            referencedColumnNames: ['id'],
            onDelete: 'SET NULL',
        });
    }
}
