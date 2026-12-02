const express = require('express');
const app = express();

const sql = require('mssql');
const dbConfig = require('./dbConfig');

const Joi = require('joi');
const copySchema = Joi.object({
    isbn: Joi.string().length(10).required(),
    copyNo: Joi.number().integer().min(1).required()
});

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

app.get('/books', async (req, res) => {
    const { title } = req.query;

    let connection;

    try {
        connection = await sql.connect(dbConfig);

        const request = connection.request();

        let query =
            'SELECT ISBN, Title, YearPublish, PublisherID, BookCat FROM Book';

        if (title) {
            query += " WHERE Title LIKE '%' + @title + '%'";

            request.input(
                'title',
                sql.VarChar(200),
                title
            );
        }

        const result = await request.query(query);

        res.status(200).json(result.recordset);

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: 'Server error'
        });

    } finally {

        if (connection) {
            await connection.close();
        }
    }
});

app.get('/books/:isbn', async (req, res) => {
    let connection;

    try {
        connection = await sql.connect(dbConfig);

        const isbn = req.params.isbn;

        const result = await connection
            .request()
            .input('isbn', sql.Char(10), isbn)
            .query(`
                SELECT
                    ISBN,
                    Title,
                    YearPublish,
                    PublisherID,
                    BookCat
                FROM Book
                WHERE ISBN = @isbn
            `);

        if (result.recordset.length === 0) {
            return res.status(404).json({
                error: 'Not found'
            });
        }

        res.json(result.recordset[0]);

    } catch (err) {
        console.error(err);
        res.status(500).json({
            error: 'Database error'
        });
    } finally {
        if (connection) await connection.close();
    }
});

app.post('/books', async (req, res) => {
    let connection;
    let transaction;

    try {
        connection = await sql.connect(dbConfig);

        const {
            isbn,
            title,
            yearPublish,
            publisherId,
            bookCat,
            authorId
        } = req.body;

        transaction = new sql.Transaction(connection);

        await transaction.begin();

        await transaction
            .request()
            .input('isbn', sql.Char(10), isbn)
            .input('title', sql.VarChar, title)
            .input('yearPublish', sql.Char(4), yearPublish)
            .input('publisherId', sql.Int, publisherId)
            .input('bookCat', sql.Char(2), bookCat)
            .query(`
                INSERT INTO Book
                (ISBN, Title, YearPublish, PublisherID, BookCat)
                VALUES
                (@isbn, @title, @yearPublish, @publisherId, @bookCat)
            `);

        await transaction
            .request()
            .input('isbn', sql.Char(10), isbn)
            .input('authorId', sql.Int, authorId)
            .query(`
                INSERT INTO BookAuthor
                (ISBN, AuthorID)
                VALUES
                (@isbn, @authorId)
            `);

        await transaction.commit();

        res.status(201).json({
            isbn,
            title
        });

    } catch (err) {

        if (transaction) {
            await transaction.rollback();
        }

        console.error(err);

        res.status(500).json({
            error: 'Database error'
        });

    } finally {

        if (connection) {
            await connection.close();
        }
    }
});

app.get('/bookcopies', async (req, res) => {
    let connection;

    try {
        connection = await sql.connect(dbConfig);

        const result = await connection
            .request()
            .query(`
                SELECT
                    ISBN,
                    CopyNo,
                    DateIn,
                    RentalRate,
                    Status
                FROM BookCopy
            `);

        res.json(result.recordset);

    } catch (err) {
        console.error(err);
        res.status(500).json({
            error: 'Database error'
        });
    } finally {
        if (connection) await connection.close();
    }
});

app.get('/bookcopies/:isbn', async (req, res) => {
    let connection;

    try {
        connection = await sql.connect(dbConfig);

        const isbn = req.params.isbn;

        const result = await connection
            .request()
            .input('isbn', sql.Char(10), isbn)
            .query(`
                SELECT
                    ISBN,
                    CopyNo,
                    DateIn,
                    RentalRate,
                    Status
                FROM BookCopy
                WHERE ISBN = @isbn
            `);

        if (result.recordset.length === 0) {
            return res.status(404).json({
                error: 'Not found'
            });
        }

        res.json(result.recordset);

    } catch (err) {
        console.error(err);
        res.status(500).json({
            error: 'Database error'
        });
    } finally {
        if (connection) await connection.close();
    }
});

app.get('/books/:isbn/copies/:copyNo', async (req, res) => {
  let connection;
  try {
    connection = await sql.connect(dbConfig);
    const request = connection.request();

    request.input('isbn', sql.Char(10), req.params.isbn);
    request.input('copyNo', sql.TinyInt, req.params.copyNo);

    const result = await request.query(
      'SELECT ISBN, CopyNo, RentalRate, Status FROM BookCopy ' +
      'WHERE ISBN = @isbn AND CopyNo = @copyNo'
    );

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Not found' });
    }

    res.status(200).json(result.recordset[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  } finally {
    if (connection) await connection.close();
  }
});


app.put('/books/:isbn/copies/:copyNo', async (req, res) => {
  let connection;
  try {
    connection = await sql.connect(dbConfig);
    const request = connection.request();

    request.input('isbn', sql.Char(10), req.params.isbn);
    request.input('copyNo', sql.TinyInt, req.params.copyNo);
    request.input('rentalRate', sql.SmallMoney, req.body.rentalRate);

    const result = await request.query(
      'UPDATE BookCopy SET RentalRate = @rentalRate OUTPUT INSERTED.* ' +
      'WHERE ISBN = @isbn AND CopyNo = @copyNo'
    );

    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ error: 'Not found' });
    }

    res.status(200).json(result.recordset[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  } finally {
    if (connection) await connection.close();
  }
});

app.delete('/books/:isbn/copies/:copyNo', async (req, res) => {
  let connection;

  try {
    connection = await sql.connect(dbConfig);
    const request = connection.request();

    request.input('isbn', sql.Char(10), req.params.isbn);
    request.input('copyNo', sql.TinyInt, req.params.copyNo);

    const result = await request.query(
      'DELETE FROM BookCopy WHERE ISBN = @isbn AND CopyNo = @copyNo'
    );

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

async function checkAvailable(isbn, copyNo) {
  let connection;
  try {
    connection = await sql.connect(dbConfig);

    const result = await connection.request()
      .input('isbn', sql.Char(10), isbn)
      .input('copyNo', sql.TinyInt, copyNo)
      .query('SELECT Status FROM BookCopy WHERE ISBN = @isbn AND CopyNo = @copyNo');

    if (result.recordset.length === 0) return null;

    return result.recordset[0].Status === 'D';

  } finally {
    if (connection) await connection.close();
  }
}

async function markRented(isbn, copyNo) {
  let connection;

  try {
    connection = await sql.connect(dbConfig);

    await connection.request()
      .input('isbn', sql.Char(10), isbn)
      .input('copyNo', sql.TinyInt, copyNo)
      .query("UPDATE BookCopy SET Status = 'M' WHERE ISBN = @isbn AND CopyNo = @copyNo");

  } finally {
    if (connection) await connection.close();
  }
}

async function markReturned(isbn, copyNo) {
  let connection;

  try {
    connection = await sql.connect(dbConfig);

    await connection.request()
      .input('isbn', sql.Char(10), isbn)
      .input('copyNo', sql.TinyInt, copyNo)
      .query("UPDATE BookCopy SET Status = 'D' WHERE ISBN = @isbn AND CopyNo = @copyNo");

  } finally {
    if (connection) await connection.close();
  }
}

app.put('/books/:isbn/copies/:copyNo/rent', async (req, res) => {

    const { error, value } = copySchema.validate(req.params);

    if (error) {
        return res.status(400).json({
            error: error.details[0].message
        });
    }

    const isbn = value.isbn;
    const copyNo = value.copyNo;

  try {

    const available = await checkAvailable(isbn, copyNo);

    if (available === null) {
      return res.status(404).json({ error: 'Not found' });
    }

    if (available === false) {
      return res.status(409).json({
        error: 'Copy is already rented'
      });
    }

    await markRented(isbn, copyNo);

    res.status(200).json({
      ISBN: isbn,
      copyNo: copyNo,
      Status: 'M'
    });

  } catch (err) {

    console.error(err);

    res.status(500).json({
      error: 'Server error'
    });
  }

});

app.put('/books/:isbn/copies/:copyNo/return', async (req, res) => {

    const { error, value } = copySchema.validate(req.params);

    if (error) {
        return res.status(400).json({
            error: error.details[0].message
        });
    }

    try {

        const available = await checkAvailable(value.isbn, value.copyNo);

        if (available === null) {
            return res.status(404).json({ error: 'Not found' });
        }

        if (available === true) {
            return res.status(409).json({
                error: 'Copy is not rented'
            });
        }

        await markReturned(value.isbn, value.copyNo);

        res.status(200).json({
            ISBN: value.isbn,
            copyNo: value.copyNo,
            Status: 'D'
        });

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: 'Server error'
        });
    }
});

app.listen(3000, () => {
    console.log('Listening on port 3000');
});