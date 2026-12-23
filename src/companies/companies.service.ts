import { BadRequestException, Injectable } from '@nestjs/common';
import { CreateCompanyDto } from './dto/create-company.dto';
import { UpdateCompanyDto } from './dto/update-company.dto';
import type { IUser } from '../users/users.interface';
import { InjectModel } from '@nestjs/mongoose';
import { Company, CompanyDocument } from './schemas/company.schema';
import type { SoftDeleteModel } from 'soft-delete-plugin-mongoose';
import { IsEmail } from 'class-validator';
import mongoose from 'mongoose';
import aqp from 'api-query-params';
import { SearchService } from '../search/search.service';

@Injectable()
export class CompaniesService {

  constructor(
    @InjectModel(Company.name)
    private companyModel: SoftDeleteModel<CompanyDocument>,
    private readonly searchService: SearchService,
  ) { }

  async create(createCompanyDto: CreateCompanyDto, user: IUser) {
    const created = await this.companyModel.create({
      ...createCompanyDto,
      createdBy: {
        _id: user._id,
        email: user.email,
      }
    });
    void this.searchService.enqueueCompanyIndex(String(created._id));
    return created;
  }

  async findAll(currentPage: number, limit: number, qs: string) {
    const { filter, sort, population } = aqp(qs);
    delete filter.current;
    delete filter.pageSize;
    let defaultLimit = +limit ? +limit : 10;
    let offset = (+currentPage > 0 ? +currentPage - 1 : 0) * defaultLimit;
    const totalItems = (await this.companyModel.find(filter)).length;
    const totalPages = Math.ceil(totalItems / defaultLimit);

    const result = await this.companyModel.find(filter)
      .skip(offset)
      .limit(defaultLimit)

      .sort(sort as any)
      .populate(population)
      .exec();
    return {
      meta: {
        current: +currentPage > 0 ? +currentPage : 1,
        pageSize: defaultLimit,
        pages: totalPages,
        total: totalItems
      },
      result //kết quả query
    }
  }

  async findOne(id: string) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new BadRequestException(`not found company with id=${id}`)
    }
    return await this.companyModel.findById(id);
  }

  async update(id: string, updateCompanyDto: UpdateCompanyDto, user: IUser) {
    const res = await this.companyModel.updateOne(
      { _id: id },
      {
        ...updateCompanyDto,
        updatedBy: {
          _id: user._id,
          email: user.email,
        }
      }
    );
    void this.searchService.enqueueCompanyIndex(id);
    return res;
  }

  async remove(id: string, user: IUser) {
    await this.companyModel.updateOne(

      { _id: id },
      {

        deletedBy: {
          _id: user._id,
          email: user.email,
        },
        // isDeleted: true,
        // deletedAt: new Date(),
      }

    )
    const res = await this.companyModel.softDelete({
      _id: id
    });
    void this.searchService.enqueueCompanyDelete(id);
    return res;
  }
}
