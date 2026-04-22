import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ObjectLiteral, Repository, MoreThanOrEqual } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { MoviesService } from './movies.service';
import { Movie } from './entities/movie.entity';
import { Genre } from './entities/movie.entity';
import { CreateMovieDto } from './dto/create-movie.dto';
import { UpdateMovieDto } from './dto/update-movie.dto';

type MockRepository<T extends ObjectLiteral = any> =
  Partial<Record<keyof Repository<T>, jest.Mock>>;

const createMockRepository = <T extends ObjectLiteral = any>(): MockRepository<T> => ({
  create: jest.fn(),
  save: jest.fn(),
  find: jest.fn(),
  findOneBy: jest.fn(),
  merge: jest.fn(),
  remove: jest.fn(),
});

const movieData: CreateMovieDto = {
  title: 'Inception',
  director: 'Christopher Nolan',
  genre: Genre.SCIFI,
  year: 2010,
  rating: 8.8,
  synopsis: 'A thief who steals corporate secrets through the use of dream-sharing technology.',
};

const mockMovie: Movie = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  title: movieData.title!,
  director: movieData.director!,
  genre: movieData.genre!,
  year: movieData.year!,
  rating: movieData.rating!,
  synopsis: movieData.synopsis ?? '',
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('MoviesService', () => {
  let service: MoviesService;
  let repository: MockRepository<Movie>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MoviesService,
        {
          provide: getRepositoryToken(Movie),
          useValue: createMockRepository(),
        },
      ],
    }).compile();

    service = module.get<MoviesService>(MoviesService);
    repository = module.get<MockRepository<Movie>>(getRepositoryToken(Movie));
  });

  it('El servicio debe estar definido', () => {
    expect(service).toBeDefined();
  });

  // =============================
  // CREATE
  // =============================
  describe('create', () => {
    it('debe crear y retornar una pelicula', async () => {
      repository.create!.mockReturnValue(mockMovie);
      repository.save!.mockResolvedValue(mockMovie);

      const result = await service.create(movieData);

      expect(repository.create).toHaveBeenCalledWith(movieData);
      expect(repository.save).toHaveBeenCalledWith(mockMovie);
      expect(result).toEqual(mockMovie);
    });

    it('debe asignar un UUID automaticamente', async () => {
      repository.create!.mockReturnValue(mockMovie);
      repository.save!.mockResolvedValue(mockMovie);

      const result = await service.create(movieData);

      expect(result.id).toBeDefined();
      expect(result.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      );
    });
  });

  // =============================
  // FIND ALL
  // =============================
  describe('findAll', () => {
    it('debe retornar todas las peliculas', async () => {
      repository.find!.mockResolvedValue([mockMovie]);

      const result = await service.findAll();

      expect(repository.find).toHaveBeenCalled();
      expect(result).toEqual([mockMovie]);
    });
  });

  // =============================
  // FIND ONE
  // =============================
  describe('findOne', () => {
    it('debe retornar una pelicula si existe', async () => {
      repository.findOneBy!.mockResolvedValue(mockMovie);

      const result = await service.findOne(mockMovie.id);

      expect(repository.findOneBy).toHaveBeenCalledWith({ id: mockMovie.id });
      expect(result).toEqual(mockMovie);
    });

    it('debe lanzar NotFoundException si no existe', async () => {
      repository.findOneBy!.mockResolvedValue(null);

      await expect(service.findOne('uuid-falso')).rejects.toThrow(NotFoundException);
    });
  });

  // =============================
  // UPDATE
  // =============================
  describe('update', () => {
    const updateData: UpdateMovieDto = {
      title: 'Updated Title',
    };

    it('debe actualizar una pelicula', async () => {
      repository.findOneBy!.mockResolvedValue(mockMovie);
      repository.save!.mockResolvedValue({ ...mockMovie, ...updateData });

      const result = await service.update(mockMovie.id, updateData);

      expect(repository.findOneBy).toHaveBeenCalledWith({ id: mockMovie.id });
      expect(repository.merge).toHaveBeenCalledWith(mockMovie, updateData);
      expect(repository.save).toHaveBeenCalled();
      expect(result.title).toBe(updateData.title);
    });

    it('debe lanzar NotFoundException si no existe', async () => {
      repository.findOneBy!.mockResolvedValue(null);

      await expect(service.update('fake-id', updateData))
        .rejects
        .toThrow(NotFoundException);
    });
  });

  // =============================
  // SEARCH (CLAVE DEL PARCIAL)
  // =============================
  describe('search', () => {

    it('sin filtros debe retornar todo', async () => {
      repository.find!.mockResolvedValue([mockMovie]);

      const result = await service.search({});

      expect(repository.find).toHaveBeenCalledWith({ where: {} });
      expect(result).toEqual([mockMovie]);
    });

    it('filtrar por genero', async () => {
      await service.search({ genre: Genre.DRAMA });

      expect(repository.find).toHaveBeenCalledWith({
        where: { genre: Genre.DRAMA },
      });
    });

    it('filtrar por año', async () => {
      await service.search({ year: 2010 });

      expect(repository.find).toHaveBeenCalledWith({
        where: { year: 2010 },
      });
    });

    it('filtrar por rating minimo', async () => {
      await service.search({ minRating: 8 });

      expect(repository.find).toHaveBeenCalledWith({
        where: {
          rating: MoreThanOrEqual(8),
        },
      });
    });

    it('combinar filtros', async () => {
      await service.search({
        genre: Genre.DRAMA,
        year: 2010,
        minRating: 8,
      });

      expect(repository.find).toHaveBeenCalledWith({
        where: {
          genre: Genre.DRAMA,
          year: 2010,
          rating: MoreThanOrEqual(8),
        },
      });
    });

    it('debe retornar array vacio si no hay resultados', async () => {
      repository.find!.mockResolvedValue([]);

      const result = await service.search({});

      expect(result).toEqual([]);
    });

  });

});