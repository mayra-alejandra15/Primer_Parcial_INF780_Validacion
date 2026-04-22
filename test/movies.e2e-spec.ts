import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { DataSource } from 'typeorm';

const movieData = {
  title: 'Inception',
  director: 'Christopher Nolan',
  genre: 'sci-fi',
  year: 2010,
  rating: 8.8,
  synopsis: 'A thief who steals corporate secrets through the use of dream-sharing technology.',
};

const updateData = {
  rating: 9.0,
  synopsis: 'Updated synopsis for testing purposes.',
};

const invalidUuid = 'not-a-valid-uuid';
const nonExistentUuid = '00000000-0000-4000-a000-000000000000';

describe('Movies E2E', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let createdMovieId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        errorHttpStatusCode: 422,
      }),
    );
    await app.init();

    dataSource = moduleFixture.get<DataSource>(DataSource);
    await dataSource.query('DELETE FROM movies');
  });

  afterAll(async () => {
    await dataSource.query('DELETE FROM movies');
    await app.close();
  });
  // =============================
  // CREATE
  // =============================
  it('POST /movies → crear película', async () => {
    const res = await request(app.getHttpServer())
      .post('/movies')
      .send(movieData)
      .expect(201);

    expect(res.body.id).toBeDefined();
    expect(res.body.title).toBe(movieData.title);

    createdMovieId = res.body.id;
  });

  // =============================
  // GET ALL
  // =============================
  it('GET /movies → obtener todas', async () => {
    const res = await request(app.getHttpServer())
      .get('/movies')
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);
  });

  // =============================
  // GET ONE
  // =============================
  it('GET /movies/:id → obtener una', async () => {
    const res = await request(app.getHttpServer())
      .get(`/movies/${createdMovieId}`)
      .expect(200);

    expect(res.body.id).toBe(createdMovieId);
  });

  // =============================
  // UPDATE
  // =============================
  it('PATCH /movies/:id → actualizar', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/movies/${createdMovieId}`)
      .send(updateData)
      .expect(200);

    expect(res.body.rating).toBe(updateData.rating);
  });

  // =============================
  // DELETE
  // =============================
  it('DELETE /movies/:id → eliminar', async () => {
    await request(app.getHttpServer())
      .delete(`/movies/${createdMovieId}`)
      .expect(200);
  });

  // =============================
  // SEARCH (PARTE CLAVE DEL EXAMEN)
  // =============================
  describe('Movies Search (e2e)', () => {

    const seedMovies = [
      { title: 'Inception', director: 'C. Nolan', genre: 'sci-fi', year: 2010, rating: 8.8 },
      { title: 'Interstellar', director: 'C. Nolan', genre: 'sci-fi', year: 2014, rating: 8.6 },
      { title: 'The Godfather', director: 'F. Coppola', genre: 'drama', year: 1972, rating: 9.2 },
      { title: 'Pulp Fiction', director: 'Q. Tarantino', genre: 'drama', year: 1994, rating: 8.9 },
      { title: 'The Dark Knight', director: 'C. Nolan', genre: 'action', year: 2008, rating: 9.0 },
      { title: 'Toy Story', director: 'J. Lasseter', genre: 'animation', year: 1995, rating: 8.3 },
    ];

    beforeAll(async () => {
      await dataSource.query('DELETE FROM movies');

      for (const movie of seedMovies) {
        await request(app.getHttpServer())
          .post('/movies')
          .send(movie);
      }
    });

    it('D1: todas', async () => {
      const res = await request(app.getHttpServer())
        .get('/movies/search');

      expect(res.body.length).toBe(6);
    });

    it('D2: sci-fi', async () => {
      const res = await request(app.getHttpServer())
        .get('/movies/search?genre=sci-fi');

      expect(res.body.length).toBe(2);
    });

    it('D3: año', async () => {
      const res = await request(app.getHttpServer())
        .get('/movies/search?year=1994');

      expect(res.body.some((m: any) => m.title === 'Pulp Fiction')).toBe(true);
    });

    it('D4: rating >= 9', async () => {
      const res = await request(app.getHttpServer())
        .get('/movies/search?minRating=9');

      expect(res.body.length).toBe(2);
    });

    it('D5: combinados', async () => {
      const res = await request(app.getHttpServer())
        .get('/movies/search?genre=drama&minRating=9');

      expect(res.body.length).toBe(1);
      expect(res.body[0].title).toBe('The Godfather');
    });

    it('D6: sin resultados', async () => {
      const res = await request(app.getHttpServer())
        .get('/movies/search?genre=horror');

      expect(res.body).toEqual([]);
    });

    it('D7: año sin resultados', async () => {
      const res = await request(app.getHttpServer())
        .get('/movies/search?year=2030');

      expect(res.body).toEqual([]);
    });

    it('D8: inválido', async () => {
      await request(app.getHttpServer())
        .get('/movies/search?year=invalid')
        .expect(422);
    });

  });
});
