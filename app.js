const express = require('express');
const app = express();

const sql = require('mssql');
const dbConfig = require('./dbConfig');

app.use(express.json());


app.get('/', (req, res) => {
    res.send('Welcome to the Book Category API');
});

app.get('/categories', (req, res) => {
    res.json([
        { id: 1, name: 'Fiction' },
        { id: 2, name: 'Non-Fiction' },
        { id: 3, name: 'Biography' }
    ]);
});

app.get('/about', (req, res) => {
    res.send('My name is Javier. I am a student learning Backend Development.');
});

app.get('/authors', async (req, res) => {
    let connection;

    try {
        connection = await sql.connect(dbConfig);

        const result = await connection
            .request()
            .query('SELECT AuthorID AS id, Name AS name FROM Author');

        res.json(result.recordset);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        if (connection) await connection.close();
    }
});

app.get('/authors/:id', async (req, res) => {
    let connection;

    try {
        connection = await sql.connect(dbConfig);

        const authorId = parseInt(req.params.id);

        const result = await connection
            .request()
            .input('id', sql.Int, authorId)
            .query('SELECT AuthorID AS id, Name AS name FROM Author WHERE AuthorID = @id');

        if (result.recordset.length === 0) {
            return res.status(404).json({ error: 'Not found' });
        }

        res.json(result.recordset[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        if (connection) await connection.close();
    }
});

app.post('/authors', async (req, res) => {
    let connection;

    try {
        connection = await sql.connect(dbConfig);

        const { id, name } = req.body;

        await connection
            .request()
            .input('id', sql.Int, id)
            .input('name', sql.VarChar, name)
            .query(`
                INSERT INTO Author (AuthorID, Name)
                VALUES (@id, @name)
            `);

        res.status(201).json({ id, name });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        if (connection) await connection.close();
    }
});

app.put('/authors/:id', async (req, res) => {
    let connection;

    try {
        connection = await sql.connect(dbConfig);

        const authorId = parseInt(req.params.id);
        const { name } = req.body;

        const result = await connection
            .request()
            .input('id', sql.Int, authorId)
            .input('name', sql.VarChar, name)
            .query(`
                UPDATE Author
                SET Name = @name
                WHERE AuthorID = @id
            `);

        if (result.rowsAffected[0] === 0) {
            return res.status(404).json({ error: 'Not found' });
        }

        res.json({
            id: authorId,
            name
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        if (connection) await connection.close();
    }
});

app.delete('/authors/:id', async (req, res) => {
    let connection;

    try {
        connection = await sql.connect(dbConfig);

        const authorId = parseInt(req.params.id);

        const result = await connection
            .request()
            .input('id', sql.Int, authorId)
            .query('DELETE FROM Author WHERE AuthorID = @id');

        if (result.rowsAffected[0] === 0) {
            return res.status(404).json({ error: 'Not found' });
        }

        res.status(204).send();
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        if (connection) await connection.close();
    }
});

app.listen(3000, () => {
    console.log('Listening on port 3000');
});